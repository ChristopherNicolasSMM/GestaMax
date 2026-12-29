package io.gestamax.app

import org.junit.Assert.*
import org.junit.Test

class LocalOriginPolicyTest {
    @Test fun localAssetsAndHashNavigation() {
        assertTrue(LocalOriginPolicy.allowsNavigation(LocalOriginPolicy.ENTRY_URL + "#/home"))
        assertEquals("js/app.mjs", LocalOriginPolicy.assetName(LocalOriginPolicy.ORIGIN + "/assets/js/app.mjs"))
        assertFalse(LocalOriginPolicy.allowsNavigation(LocalOriginPolicy.ORIGIN + "/assets/js/app.mjs"))
    }

    @Test fun blocksForeignAndAmbiguousUrls() {
        listOf("http://appassets.androidplatform.net/assets/index.html",
            "https://appassets.androidplatform.net.evil.test/assets/index.html",
            "https://evil.test/assets/index.html", "file:///android_asset/index.html",
            "content://appassets.androidplatform.net/assets/index.html",
            "https://appassets.androidplatform.net:443/assets/index.html",
            "https://user@appassets.androidplatform.net/assets/index.html",
            "https://appassets.androidplatform.net/assets/%69ndex.html",
            "https://appassets.androidplatform.net/assets/../assets/index.html",
            "https://appassets.androidplatform.net/assets/index.html?next=evil",
            "https://appassets.androidplatform.net/assets/missing.html").forEach {
            assertNull(it, LocalOriginPolicy.assetName(it))
        }
    }

    @Test fun bridgeRequiresMainFrameExactOriginAndEntryPage() {
        val origin = LocalOriginPolicy.ORIGIN
        val entry = LocalOriginPolicy.ENTRY_URL
        assertTrue(LocalOriginPolicy.allowsBridge(origin, true, entry+"#/profile"))
        assertFalse(LocalOriginPolicy.allowsBridge(origin, false, entry))
        assertFalse(LocalOriginPolicy.allowsBridge("https://evil.test", true, entry))
        assertFalse(LocalOriginPolicy.allowsBridge(origin, true, null))
        assertFalse(LocalOriginPolicy.allowsBridge(origin, true, origin+"/assets/js/app.mjs"))
    }
}
