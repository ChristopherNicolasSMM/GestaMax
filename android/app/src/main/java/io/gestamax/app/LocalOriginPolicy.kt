package io.gestamax.app

import java.net.URI

/** Lista fechada: caminhos sem escapes, credenciais, query ou portas não esperadas. */
object LocalOriginPolicy {
    const val ORIGIN = "https://appassets.androidplatform.net"
    const val ENTRY_URL = "$ORIGIN/assets/index.html"
    val assets = setOf(
        "index.html", "assets/mark.svg", "css/tokens.css", "css/base.css", "css/components.css", "css/layout.css",
        "js/app.mjs", "js/model.mjs", "js/fixtures.mjs", "js/store.mjs", "js/router.mjs", "js/ui.mjs",
        "js/pages.mjs", "js/native.mjs", "js/real.mjs"
    )

    private fun parse(value: String): URI? = try { URI(value) } catch (_: Exception) { null }
    private fun trusted(uri: URI): Boolean =
        uri.scheme == "https" && uri.rawAuthority == "appassets.androidplatform.net" &&
            uri.rawUserInfo == null && uri.port == -1 && uri.rawQuery == null

    fun allowsOrigin(value: String): Boolean {
        val uri = parse(value) ?: return false
        return trusted(uri) && (uri.rawPath.isNullOrEmpty() || uri.rawPath == "/") && uri.rawFragment == null
    }
    fun assetName(value: String): String? {
        val uri = parse(value) ?: return null
        if (!trusted(uri) || !uri.rawPath.orEmpty().startsWith("/assets/")) return null
        val path = uri.rawPath.removePrefix("/assets/")
        return path.takeIf { it in assets && (uri.rawFragment == null || it == "index.html") }
    }
    fun allowsNavigation(value: String): Boolean = assetName(value) == "index.html"
    fun allowsBridge(origin: String, mainFrame: Boolean, page: String?): Boolean =
        mainFrame && allowsOrigin(origin) && page != null && allowsNavigation(page)
}
