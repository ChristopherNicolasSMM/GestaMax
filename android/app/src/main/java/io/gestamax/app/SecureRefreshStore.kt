package io.gestamax.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Só o refresh token persistido, AES-GCM com chave não exportável do Android Keystore. */
internal class SecureRefreshStore(context: Context) : RefreshStore {
    private val preferences = context.getSharedPreferences("gestamax_dev_auth_v1", Context.MODE_PRIVATE)
    private val alias = "gestamax.dev.auth.v1"
    private val aad = "gestamax-dev-refresh-v1".toByteArray(Charsets.UTF_8)
    private fun key(create: Boolean): SecretKey? {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias,null) as? SecretKey)?.let { return it }
        if (!create) return null
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true).build())
        }.generateKey()
    }
    override fun read(): String? {
        val packed = preferences.getString("refresh",null) ?: return null
        try {
            val bytes = Base64.decode(packed,Base64.NO_WRAP)
            require(bytes.size in 29..8192)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE,key(false) ?: throw IllegalStateException(),GCMParameterSpec(128,bytes.copyOfRange(0,12)))
            cipher.updateAAD(aad)
            return String(cipher.doFinal(bytes.copyOfRange(12,bytes.size)),Charsets.UTF_8)
        } catch (_: Exception) {
            clear()
            throw AuthFailure("SECURE_STORAGE_ERROR")
        }
    }
    override fun save(value: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE,key(true))
        cipher.updateAAD(aad)
        check(cipher.iv.size == 12)
        val packed = cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        check(preferences.edit().putString("refresh",Base64.encodeToString(packed,Base64.NO_WRAP)).commit())
    }
    override fun clear() {
        if (!preferences.edit().remove("refresh").commit()) {
            // Mesmo se o armazenamento falhar, invalidar a chave do ciphertext antigo.
            KeyStore.getInstance("AndroidKeyStore").apply { load(null); deleteEntry(alias) }
            throw AuthFailure("SECURE_STORAGE_ERROR")
        }
    }
}
internal object AuthRuntime {
    private var instance: AuthService? = null
    @Synchronized fun service(context: Context): AuthService = instance ?: AuthService(
        SupabaseTransport(BuildConfig.SUPABASE_PUBLISHABLE_KEY), SecureRefreshStore(context.applicationContext)
    ).also { instance = it }
    fun configured() = SupabaseTransport(BuildConfig.SUPABASE_PUBLISHABLE_KEY).configured
}
