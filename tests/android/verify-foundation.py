"""Verificação estática, não substitui Gradle, lint nem execução WebView."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import unittest

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "android/app/src/main"
KOTLIN = APP / "java/io/gestamax/app"

class Foundation(unittest.TestCase):
    def test_assets_allowlist_and_sourceset_match(self):
        actual = {p.relative_to(ROOT / "frontend").as_posix() for p in (ROOT / "frontend").rglob("*") if p.is_file()}
        policy = (KOTLIN / "LocalOriginPolicy.kt").read_text()
        block = policy.split("val assets = setOf(",1)[1].split(")",1)[0]
        self.assertEqual(actual, set(re.findall(r'"([^"]+)"',block)))
        gradle = (ROOT / "android/app/build.gradle.kts").read_text()
        self.assertIn('assets.srcDir("../../frontend")',gradle)
        expected = gradle.split("val expected = listOf(",1)[1].split(")",1)[0]
        self.assertEqual(actual, set(re.findall(r'"([^"]+)"',expected)))

    def test_manifest_offline_and_xml_valid(self):
        ns = "{http://schemas.android.com/apk/res/android}"
        manifest = ET.parse(APP / "AndroidManifest.xml").getroot()
        self.assertEqual(manifest.findall("uses-permission"), [])
        app = manifest.find("application")
        self.assertEqual(app.get(ns+"allowBackup"),"false")
        self.assertEqual(app.get(ns+"usesCleartextTraffic"),"false")
        self.assertEqual(len(app.findall("activity")),1)
        for xml in (APP / "res").rglob("*.xml"): ET.parse(xml)

    def test_api27_navigation_bar_attribute_is_qualified(self):
        base = (APP / "res/values/styles.xml").read_text()
        qualified = (APP / "res/values-v27/styles.xml").read_text()
        self.assertNotIn("windowLightNavigationBar", base)
        self.assertIn('name="android:windowLightNavigationBar"', qualified)
        self.assertIn('parent="AppTheme.Base"', qualified)

    def test_local_webview_and_no_privileged_interface(self):
        src = (KOTLIN / "MainActivity.kt").read_text()
        for setting in ("allowFileAccess = false","allowContentAccess = false",
                        "allowUniversalAccessFromFileURLs = false","blockNetworkLoads = true",
                        "MIXED_CONTENT_NEVER_ALLOW","handler.cancel()","request.isForMainFrame",
                        "LocalOriginPolicy.allowsBridge","WebViewCompat.addWebMessageListener",
                        "return blocked()"):
            self.assertIn(setting,src)
        self.assertNotRegex(src,r'\.addJavascriptInterface\s*\(')
        self.assertIn("connect-src 'none'",(ROOT/"frontend/index.html").read_text())
        self.assertIn("frame-src 'none'",(ROOT/"frontend/index.html").read_text())

    def test_ci_no_distributable_artifacts(self):
        yaml = (ROOT / "codemagic.yaml").read_text()
        script = (ROOT / "tools/check-android.sh").read_text()
        self.assertNotRegex(yaml,r"(?m)^\s*(triggering|publishing|android_signing):")
        self.assertNotRegex(yaml,r"\.(apk|aab)\b")
        self.assertIn(":app:testDebugUnitTest :app:lintDebug",script)
        self.assertNotRegex(script,r":app:(assemble|bundle|install)")
        self.assertRegex(script,r"EXPECTED=[a-f0-9]{64}")

if __name__ == "__main__": unittest.main()
