#!/usr/bin/env python3
"""store_build.py finds each part of the direct download that a store build could still hold (#55)."""

import datetime
import pathlib
import plistlib
import re
import ssl
import subprocess
import tempfile
import unittest

import store_build

TEXTS = store_build.update_texts(store_build.ROOT)
NOW = datetime.datetime(2026, 12, 23)
BUNDLE_ID = "com.example.app"
CAPABILITY = "com.apple.developer.usernotifications.communication"


def profile(**changes):
    return {
        "Platform": ["OSX"],
        "ExpirationDate": NOW + datetime.timedelta(days=1),
        "Entitlements": {
            "com.apple.application-identifier": f"TEAM.{BUNDLE_ID}",
            "com.apple.developer.team-identifier": "TEAM",
            CAPABILITY: True,
        },
    } | changes


class BundleTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.app = pathlib.Path(folder.name) / "Leve.app"
        self.write("Contents/Info.plist", plistlib.dumps({"CFBundleExecutable": "Leve"}))
        self.write("Contents/MacOS/Leve", b"code")
        self.write("Contents/Resources/en.lproj/Localizable.strings", plistlib.dumps({"Settings": "Settings"}))

    def write(self, path, data):
        file = self.app / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)

    def problems(self):
        return "\n".join(store_build.bundle_problems(self.app, TEXTS))

    def test_a_clean_bundle_passes(self):
        self.assertEqual(self.problems(), "")

    def test_sparkle_is_found(self):
        self.write("Contents/Frameworks/Sparkle.framework/Versions/B/Sparkle", b"code")
        self.assertIn("Sparkle.framework is nested code", self.problems())

    def test_an_update_key_is_found(self):
        self.write("Contents/Info.plist", plistlib.dumps({"CFBundleExecutable": "Leve", "SUEnableAutomaticChecks": True}))
        self.assertIn("Info.plist sets SUEnableAutomaticChecks", self.problems())

    def test_an_update_text_is_found_in_the_code_and_in_a_table(self):
        self.write("Contents/MacOS/Leve", "Check for Updates…".encode())
        self.write("Contents/Resources/en.lproj/Localizable.strings", plistlib.dumps({"Updates": "Updates"}))
        self.assertIn("MacOS/Leve holds the update text «Check for Updates…»", self.problems())
        self.assertIn("Localizable.strings holds the update text «Updates»", self.problems())

    def test_a_file_only_its_owner_reads_is_found(self):
        self.write("Contents/embedded.provisionprofile", b"profile")
        self.assertEqual(list(store_build.mode_problems(self.app)), [])
        (self.app / "Contents/embedded.provisionprofile").chmod(0o600)
        self.assertEqual(
            list(store_build.mode_problems(self.app)),
            ["Leve.app/Contents/embedded.provisionprofile is not readable by every user"],
        )

    def test_a_missing_table_is_not_a_pass(self):
        (self.app / "Contents/Resources/en.lproj/Localizable.strings").unlink()
        self.assertIn("no Localizable table", self.problems())


class CodeTests(unittest.TestCase):
    def test_network_code_is_found(self):
        found = "\n".join(store_build.code_problems(
            "/System/Library/Frameworks/Network.framework/Network", "_OBJC_CLASS_$_NSURLSession\n_getaddrinfo\n_connected"))
        self.assertIn("links Network.framework", found)
        self.assertIn("NSURLSession", found)
        self.assertIn("_getaddrinfo", found)
        self.assertNotIn("_connected", found)

    def test_the_signature_has_the_sandbox_and_no_network(self):
        sandbox = {store_build.SANDBOX: True}
        self.assertEqual(list(store_build.entitlement_problems(sandbox)), [])
        self.assertEqual(len(list(store_build.entitlement_problems({}))), 1)
        network = sandbox | {"com.apple.security.network.client": True}
        self.assertEqual(len(list(store_build.entitlement_problems(network))), 1)


class NumberTests(unittest.TestCase):
    def test_only_a_higher_number_passes(self):
        self.assertEqual(list(store_build.number_problems("401", 400)), [])
        for build in ("400", "399", "0.4", ""):
            self.assertEqual(len(list(store_build.number_problems(build, 400))), 1, build)


class ProfileTests(unittest.TestCase):
    def sign(self, found):
        return store_build.store_entitlements(found, {CAPABILITY: True}, BUNDLE_ID, NOW)

    def test_the_identifiers_come_from_the_profile(self):
        self.assertEqual(self.sign(profile())["com.apple.application-identifier"], f"TEAM.{BUNDLE_ID}")

    def test_a_profile_that_does_not_fit_is_refused(self):
        other_app = {"com.apple.application-identifier": "TEAM.other", "com.apple.developer.team-identifier": "TEAM"}
        for changes, words in (
            ({"Platform": ["iOS"]}, "not for macOS"),
            ({"ProvisionsAllDevices": True}, "direct distribution"),
            ({"ExpirationDate": NOW}, "expired"),
            ({"Entitlements": other_app}, "does not grant"),
            ({"Entitlements": {}}, f"not for {BUNDLE_ID}"),
        ):
            with self.assertRaisesRegex(SystemExit, words):
                self.sign(profile(**changes))


class SplitTests(unittest.TestCase):
    """Invented certificates, through the real openssl and its .p12, as the workflow does."""

    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.folder = pathlib.Path(folder.name)
        cls.certificates, cls.bags = {}, {}
        for name in ("application", "installer", "company"):
            key, public, bundle = (str(cls.folder / f"{name}.{kind}") for kind in ("key", "crt", "p12"))
            cls.run_openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", f"/CN={name}", "-keyout", key, "-out", public)
            cls.run_openssl("pkcs12", "-export", "-inkey", key, "-in", public, "-passout", "pass:x", "-out", bundle)
            cls.bags[name] = cls.run_openssl("pkcs12", "-in", bundle, "-passin", "pass:x", "-nodes")
            cls.certificates[name] = ssl.PEM_cert_to_DER_cert(pathlib.Path(public).read_text())
        cls.wanted = {name: cls.certificates[name] for name in ("application", "installer")}

    @staticmethod
    def run_openssl(*words):
        return subprocess.run(["openssl", *words], capture_output=True, text=True, check=True).stdout

    def test_each_identity_gets_its_own_key(self):
        found = store_build.split(self.bags["installer"] + self.bags["application"], self.wanted)
        for name, text in found.items():
            path = self.folder / f"{name}.pem"
            path.write_text(text)
            public = self.run_openssl("x509", "-in", str(path), "-noout", "-pubkey")
            self.assertEqual(public, self.run_openssl("pkey", "-in", str(path), "-pubout"))
            self.assertIn(name, self.run_openssl("x509", "-in", str(path), "-noout", "-subject"))

    def test_another_identity_is_refused(self):
        with self.assertRaisesRegex(SystemExit, "not one of the two"):
            store_build.split("".join(self.bags.values()), self.wanted)

    def test_a_missing_identity_is_named(self):
        with self.assertRaisesRegex(SystemExit, "lacks the installer"):
            store_build.split(self.bags["application"], self.wanted)


class WorkflowTests(unittest.TestCase):
    TEXT = (store_build.ROOT / ".github/workflows/store-upload.yml").read_text(encoding="utf-8")

    def test_it_only_validates_unless_asked(self):
        self.assertRegex(self.TEXT, r"upload:\n(?: {8}.+\n)+? {8}default: false\n")
        self.assertNotRegex(self.TEXT, r"(?m)^  (push|schedule|pull_request)")
        self.assertRegex(self.TEXT, r'if \[ "\$UPLOAD" = true \]; then\n +scripts/upload-store.sh\n +else\n +scripts/upload-store.sh --validate-only')

    def test_every_secret_is_required_first(self):
        required = self.TEXT.split("for name in ")[1].split("; do")[0].replace("\\", " ").split()
        self.assertEqual(set(re.findall(r"secrets\.(\w+)", self.TEXT)), set(required))

    def test_the_credentials_always_go(self):
        self.assertRegex(self.TEXT, r"if: always\(\)\n +run: \|\n +security delete-keychain")


if __name__ == "__main__":
    unittest.main()
