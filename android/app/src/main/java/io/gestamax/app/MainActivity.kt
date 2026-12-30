package io.gestamax.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.view.WindowManager
import org.json.JSONObject
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.net.http.SslError
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream

class MainActivity : Activity() {
    private var webView: WebView? = null
    private var bridgeAttached = false
    private val bridgeWorker = ThreadPoolExecutor(1,1,0,TimeUnit.MILLISECONDS,ArrayBlockingQueue<Runnable>(8))
    private var authOpening = false
    private val auth by lazy { AuthRuntime.service(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        openLocalInterface()
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Suppress("DEPRECATION")
    private fun openLocalInterface() {
        disposeWebView()
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        val protocol = BridgeProtocol(BuildConfig.VERSION_NAME, ::realRequest, AuthRuntime.configured()) {
            theme -> runOnUiThread { if (!isDestroyed) applyTheme(theme) }
        }
        val view = try { WebView(this) } catch (_: RuntimeException) { showError(); return }
        webView = view
        WebView.setWebContentsDebuggingEnabled(false)
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true // Somente tema; sessão e fixtures em memória.
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            blockNetworkLoads = true
            safeBrowsingEnabled = true
        }
        view.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                !request.isForMainFrame || request.method != "GET" ||
                    !LocalOriginPolicy.allowsNavigation(request.url.toString())

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val asset = LocalOriginPolicy.assetName(request.url.toString())
                if (request.method != "GET" || asset == null) return blocked()
                val response = loader.shouldInterceptRequest(request.url) ?: return blocked()
                // MimeTypeMap varia por Android: módulos ES precisam de MIME JavaScript explícito.
                if (asset.endsWith(".mjs")) { response.mimeType = "text/javascript"; response.encoding = "UTF-8" }
                return response
            }
            override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
                handler.cancel()
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame && webView === view) view.post { if (webView === view) showError() }
            }
            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
                if (request.isForMainFrame && webView === view) view.post { if (webView === view) showError() }
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                if (webView === view) showError(rendererGone = true) else view.destroy()
                return true
            }
        }

        // Sem fallback por addJavascriptInterface: se o motor não suporta a API, a demo continua sem bridge.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(view, "GestaMaxNative", setOf(LocalOriginPolicy.ORIGIN)) {
                sourceView, message, sourceOrigin, isMainFrame, reply ->
                if (sourceView === webView && LocalOriginPolicy.allowsBridge(
                        sourceOrigin.toString(), isMainFrame, sourceView.url)) {
                    val raw = try { message.data } catch (_: Exception) { null }
                    try {
                        bridgeWorker.execute {
                            val result=protocol.handle(raw)
                            runOnUiThread {
                                if (sourceView===webView && !isDestroyed &&
                                    LocalOriginPolicy.allowsBridge(sourceOrigin.toString(),isMainFrame,sourceView.url)) {
                                    try { reply.postMessage(result) } catch (_: RuntimeException) { }
                                }
                            }
                        }
                    } catch (_: java.util.concurrent.RejectedExecutionException) { /* Cliente limita fila e timeout. */ }
                }
            }
            bridgeAttached = true
        }
        setContentView(view)
        view.loadUrl(LocalOriginPolicy.ENTRY_URL)
    }

    private fun realRequest(method: String, params: JSONObject): JSONObject = when(method) {
        "auth.open" -> {
            if (auth.hasSession()) throw AuthFailure("SESSION_EXISTS")
            runOnUiThread {
                if (!isDestroyed && !isFinishing && !authOpening) {
                    authOpening=true
                    startActivity(Intent(this,AuthActivity::class.java))
                }
            }
            JSONObject().put("opened",true)
        }
        "auth.snapshot" -> auth.snapshot()
        "auth.logout" -> JSONObject().put("remoteRevoked",auth.logout())
        "profile.create" -> { auth.createProfile(params.getString("name")); JSONObject().put("created",true) }
        "workspace.create" -> JSONObject().put("id",auth.createWorkspace(params.getString("name"),params.getString("kind")))
        "invite.create" -> JSONObject().put("id",auth.invite(params.getString("workspace"),params.getString("email")))
        "invite.accept" -> JSONObject().put("id",auth.accept(params.getString("invite")))
        else -> if(method in AccessContract.fields) auth.accessRequest(method,params) else throw AuthFailure("METHOD_NOT_ALLOWED")
    }

    override fun onResume() {
        super.onResume()
        authOpening=false
        webView?.evaluateJavascript("window.dispatchEvent(new Event('gestamax-auth-return'))",null)
    }

    private fun blocked() = WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
        mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(ByteArray(0)))

    private fun applyTheme(theme: String) {
        val color = Color.parseColor(if (theme == "dark") "#101C25" else "#115E59")
        window.statusBarColor = color
        window.navigationBarColor = color
    }

    private fun disposeWebView(rendererGone: Boolean = false) {
        val view = webView ?: return
        webView = null
        if (!rendererGone) {
            if (bridgeAttached) WebViewCompat.removeWebMessageListener(view, "GestaMaxNative")
            view.stopLoading()
        }
        bridgeAttached = false
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }

    private fun showError(rendererGone: Boolean = false) {
        disposeWebView(rendererGone)
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            val padding = (24 * resources.displayMetrics.density).toInt()
            setPadding(padding, padding, padding, padding)
            addView(TextView(context).apply { setText(R.string.local_error); gravity = Gravity.CENTER })
            addView(Button(context).apply { setText(R.string.retry); setOnClickListener { openLocalInterface() } })
        })
    }

    @Deprecated("Compatibilidade com o alvo API 34; reavaliar navegação preditiva antes da publicação.")
    override fun onBackPressed() {
        val view = webView
        if (view != null && view.canGoBack()) view.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        disposeWebView()
        bridgeWorker.shutdownNow()
        super.onDestroy()
    }
}
