package io.gestamax.app

import android.app.Activity
import android.os.Bundle
import android.text.InputType
import android.text.InputFilter
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/** Credenciais e códigos somente em widgets nativos. Nenhuma Intent contém senha ou token. */
class AuthActivity : Activity() {
    private enum class Mode { LOGIN, REGISTER, CONFIRM, RECOVER, RESET }
    private var mode = Mode.LOGIN
    private val worker = Executors.newSingleThreadExecutor()
    private var busy = false
    private var emailHint = ""
    private lateinit var container: LinearLayout
    private lateinit var status: TextView
    private lateinit var email: EditText
    private var password: EditText? = null
    private var code: EditText? = null
    private val service by lazy { AuthRuntime.service(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (!AuthRuntime.configured()) { finish(); return }
        render(Mode.LOGIN)
    }
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
    private fun render(next: Mode) {
        mode = next
        container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24),dp(28),dp(24),dp(28))
            isSaveEnabled = false
        }
        val scroll = ScrollView(this).apply { addView(container); isFillViewport = true }
        setContentView(scroll)
        container.addView(TextView(this).apply {
            text = "GestaMax • Desenvolvimento"
            textSize = 15f
        })
        container.addView(TextView(this).apply {
            text = when(next) {
                Mode.LOGIN -> "Entrar"; Mode.REGISTER -> "Criar conta"; Mode.CONFIRM -> "Confirmar e-mail"
                Mode.RECOVER -> "Recuperar senha"; Mode.RESET -> "Definir nova senha"
            }
            textSize = 26f
            setPadding(0,dp(15),0,dp(16))
        })
        email = field("E-mail", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS,254).apply { setText(emailHint) }
        code = if (next == Mode.CONFIRM || next == Mode.RESET)
            field("Código ou link original do e-mail",InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD,2048) else null
        password = if (next in setOf(Mode.LOGIN,Mode.REGISTER,Mode.RESET))
            field(if (next==Mode.RESET) "Nova senha" else "Senha",InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD,128) else null
        status = TextView(this).apply {
            text = when (next) {
                Mode.REGISTER -> "Use apenas um e-mail controlado por você neste ambiente de teste. Senha com pelo menos 8 caracteres."
                Mode.CONFIRM,Mode.RESET -> "Se recebeu um link, copie o endereço original sem abri-lo. Códigos e links são de uso único."
                else -> "Acesso ao GestaMax-dev. A demonstração também exige login real."
            }
            setPadding(0,dp(12),0,dp(12))
            accessibilityLiveRegion = android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        container.addView(status)
        button(when(next) {
            Mode.LOGIN -> "Entrar"; Mode.REGISTER -> "Criar conta"; Mode.CONFIRM -> "Confirmar"; Mode.RECOVER -> "Solicitar recuperação"; Mode.RESET -> "Alterar senha"
        }) { submit() }
        if (next == Mode.LOGIN) {
            button("Criar conta") { switch(Mode.REGISTER) }
            button("Já tenho código de confirmação") { switch(Mode.CONFIRM) }
            button("Esqueci a senha") { switch(Mode.RECOVER) }
            button("Já tenho código de recuperação") { switch(Mode.RESET) }
        } else {
            button("Voltar ao login") { switch(Mode.LOGIN) }
            if (next==Mode.RECOVER) button("Já recebi o código de recuperação") { switch(Mode.RESET) }
            if (next==Mode.REGISTER) button("Já recebi o código de confirmação") { switch(Mode.CONFIRM) }
        }
        button("Cancelar") { if (!busy) finish() }
    }
    private fun field(hintText: String, input: Int, max: Int): EditText {
        container.addView(TextView(this).apply { text = hintText; setPadding(0,dp(8),0,0) })
        return EditText(this).apply {
            hint = hintText
            inputType = input
            setSingleLine(true)
            isSaveEnabled = false
            filters = arrayOf(InputFilter.LengthFilter(max))
            container.addView(this,LinearLayout.LayoutParams(-1,-2))
        }
    }
    private fun button(label: String, action: () -> Unit) {
        container.addView(Button(this).apply { text = label; setOnClickListener { if (!busy) action() } })
    }
    private fun switch(next: Mode) { emailHint=email.text.toString(); render(next) }
    private fun submit() {
        val selected=mode
        val address=email.text.toString()
        val secret=password?.text?.toString().orEmpty()
        val verification=code?.text?.toString().orEmpty()
        emailHint=address
        password?.text?.clear(); code?.text?.clear()
        busy=true
        for (i in 0 until container.childCount) container.getChildAt(i).isEnabled=false
        status.text="Aguarde…"
        worker.execute {
            try {
                val next = when(selected) {
                    Mode.LOGIN -> { service.login(address,secret); null }
                    Mode.REGISTER -> if (service.register(address,secret)) null else Mode.CONFIRM
                    Mode.CONFIRM -> { service.confirm(address,verification); null }
                    Mode.RECOVER -> { service.recover(address); Mode.RESET }
                    Mode.RESET -> { service.reset(address,verification,secret); Mode.LOGIN }
                }
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    busy=false
                    if (next==null) { setResult(RESULT_OK); finish() }
                    else {
                        render(next)
                        status.text=when(selected) {
                            Mode.REGISTER -> "Se necessário, confirme seu e-mail com o código ou link recebido."
                            Mode.RECOVER -> "Se a conta existir, as instruções serão enviadas ao e-mail informado."
                            Mode.RESET -> "Senha atualizada. Entre novamente."
                            else -> ""
                        }
                    }
                }
            } catch (error: Exception) {
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    busy=false
                    for (i in 0 until container.childCount) container.getChildAt(i).isEnabled=true
                    status.text=when((error as? AuthFailure)?.code) {
                        "INVALID_EMAIL" -> "Informe um e-mail válido."
                        "INVALID_PASSWORD" -> "Verifique a senha. Novas senhas precisam de pelo menos 8 caracteres."
                        "INVALID_CODE" -> "Código ou link inválido para este projeto e operação."
                        "VERIFICATION_IDENTITY_MISMATCH" -> "O código ou link não corresponde ao e-mail informado."
                        "NETWORK_ERROR","SERVICE_UNAVAILABLE" -> "Serviço indisponível. Verifique a conexão e tente novamente."
                        "RATE_LIMIT" -> "Muitas tentativas. Aguarde antes de tentar novamente."
                        "SESSION_EXISTS" -> "Já existe uma sessão. Volte e saia antes de entrar novamente."
                        "SECURE_STORAGE_ERROR" -> "Não foi possível proteger a sessão neste aparelho."
                        else -> "Não foi possível concluir. Verifique os dados e tente novamente."
                    }
                }
            }
        }
    }
    @Deprecated("Compatibilidade com API alvo; impede abandono durante uma operação.")
    override fun onBackPressed() { if (!busy) super.onBackPressed() }
    override fun onDestroy() { worker.shutdown(); super.onDestroy() }
}
