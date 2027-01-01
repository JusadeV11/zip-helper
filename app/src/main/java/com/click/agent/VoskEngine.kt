package com.click.agent

import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import java.io.File
import java.io.IOException

class VoskEngine(
    private val modelDir: File,
    private val onReady: () -> Unit,
    private val onError: (String) -> Unit,
    private val onPartialText: (String) -> Unit,
    private val onFinalText: (String) -> Unit
) : RecognitionListener {

    private var model: Model? = null
    private var speechService: SpeechService? = null

    fun initAndStart() {
        Thread {
            try {
                if (!modelDir.exists()) {
                    onError("Download Vosk model in Click setup first")
                    return@Thread
                }
                model = Model(modelDir.absolutePath)
                startListening()
                onReady()
            } catch (e: Exception) {
                onError("Vosk load error: ${e.message}")
            }
        }.start()
    }

    fun startListening() {
        val m = model ?: return
        stopListening()
        try {
            val recognizer = Recognizer(m, 16000.0f)
            speechService = SpeechService(recognizer, 16000.0f).apply {
                startListening(this@VoskEngine)
            }
        } catch (e: IOException) {
            onError("Mic start failed: ${e.message}")
        }
    }

    fun stopListening() {
        try {
            speechService?.stop()
            speechService?.shutdown()
        } catch (_: Exception) {}
        speechService = null
    }

    fun shutdown() {
        stopListening()
        try {
            model?.close()
        } catch (_: Exception) {}
        model = null
    }

    override fun onPartialResult(hypothesis: String?) {
        val text = extractText(hypothesis, "partial")
        if (text.isNotBlank()) onPartialText(text)
    }

    override fun onResult(hypothesis: String?) {
        val text = extractText(hypothesis, "text")
        if (text.isNotBlank()) onFinalText(text)
    }

    override fun onFinalResult(hypothesis: String?) {
        val text = extractText(hypothesis, "text")
        if (text.isNotBlank()) onFinalText(text)
    }

    override fun onError(e: Exception?) {
        onError(e?.message ?: "Vosk error")
    }

    override fun onTimeout() {
        startListening()
    }

    private fun extractText(json: String?, key: String): String {
        if (json.isNullOrBlank()) return ""
        return try {
            JSONObject(json).optString(key, "").trim()
        } catch (_: Exception) {
            ""
        }
    }
}
