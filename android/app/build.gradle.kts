plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "io.gestamax.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.gestamax.app"
        minSdk = 26
        // Distribuição privada de teste; rever API e assinatura antes da publicação.
        targetSdk = 34
        versionCode = 4
        versionName = "0.1.0-dev.P04"
        // Chave pública de cliente, injetada apenas no build; sem service_role ou chaves secretas.
        val publishable = providers.environmentVariable("GESTAMAX_SUPABASE_PUBLISHABLE_KEY").orElse("").get()
        require(publishable.isEmpty() || Regex("sb_publishable_[A-Za-z0-9_-]{10,200}").matches(publishable))
        buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"$publishable\"")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { buildConfig = true }
    sourceSets.getByName("main").assets.srcDir("../../frontend")
    lint { abortOnError = true }
}
kotlin { jvmToolchain(17) }
dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
    // Implementação real de org.json para testes JVM, não o stub do SDK.
    testImplementation("org.json:json:20240303")
}
val verifyFrontend by tasks.registering {
    val frontend = rootProject.file("../frontend")
    inputs.dir(frontend)
    doLast {
        val expected = listOf("index.html", "assets/mark.svg", "css/tokens.css", "css/base.css",
            "css/components.css", "css/layout.css", "js/app.mjs", "js/model.mjs", "js/fixtures.mjs",
            "js/store.mjs", "js/router.mjs", "js/ui.mjs", "js/pages.mjs", "js/native.mjs", "js/real.mjs")
        expected.forEach { check(frontend.resolve(it).isFile) { "Frontend ausente: $it" } }
        val actual = frontend.walkTopDown().filter { it.isFile }
            .map { it.relativeTo(frontend).invariantSeparatorsPath }.toSet()
        check(actual == expected.toSet()) { "Assets fora da lista revisada: ${actual - expected.toSet()}" }
    }
}
tasks.named("preBuild") { dependsOn(verifyFrontend) }
