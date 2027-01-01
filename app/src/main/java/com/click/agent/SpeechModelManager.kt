package com.click.agent

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipInputStream

enum class SpeechEngineType(val id: String, val label: String) {
    VOSK("vosk", "Vosk (Fast Wake Word)"),
    WHISPER("whisper", "Whisper Tiny (High Accuracy)");

    companion object {
        fun fromId(id: String?): SpeechEngineType {
            return entries.firstOrNull { it.id == id } ?: VOSK
        }
    }
}

class SpeechModelManager(private val context: Context) {

    private val prefs = context.getSharedPreferences("click_model_prefs", Context.MODE_PRIVATE)

    fun getSelectedEngine(): SpeechEngineType {
        return SpeechEngineType.fromId(prefs.getString(KEY_SELECTED_ENGINE, SpeechEngineType.VOSK.id))
    }

    fun setSelectedEngine(engine: SpeechEngineType) {
        prefs.edit().putString(KEY_SELECTED_ENGINE, engine.id).apply()
    }

    fun getVoskModelDir(): File = File(context.filesDir, "models/vosk-model-small-en-us-0.15")

    fun getWhisperModelFile(): File = File(context.filesDir, "models/ggml-tiny.en.bin")

    fun isVoskInstalled(): Boolean {
        val dir = getVoskModelDir()
        return dir.exists() && dir.isDirectory && (dir.listFiles()?.isNotEmpty() == true)
    }

    fun isWhisperInstalled(): Boolean {
        val file = getWhisperModelFile()
        return file.exists() && file.length() > 10_000_000L
    }

    suspend fun downloadVoskModel(onProgress: (Int) -> Unit): Result<File> =
        withContext(Dispatchers.IO) {
            try {
                val modelsRoot = File(context.filesDir, "models").apply { mkdirs() }
                val zipFile = File(modelsRoot, "vosk.zip")
                downloadFile(VOSK_MODEL_URL, zipFile, onProgress)

                val targetDir = getVoskModelDir()
                if (targetDir.exists()) targetDir.deleteRecursively()
                unzip(zipFile, modelsRoot)
                zipFile.delete()

                if (isVoskInstalled()) {
                    Result.success(targetDir)
                } else {
                    Result.failure(Exception("Vosk model extraction failed"))
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun downloadWhisperModel(onProgress: (Int) -> Unit): Result<File> =
        withContext(Dispatchers.IO) {
            try {
                val modelsRoot = File(context.filesDir, "models").apply { mkdirs() }
                val outFile = getWhisperModelFile()
                downloadFile(WHISPER_TINY_URL, outFile, onProgress)
                if (isWhisperInstalled()) {
                    Result.success(outFile)
                } else {
                    Result.failure(Exception("Whisper model download incomplete"))
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    private fun downloadFile(urlStr: String, destination: File, onProgress: (Int) -> Unit) {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15000
            readTimeout = 30000
            instanceFollowRedirects = true
        }
        conn.connect()
        if (conn.responseCode !in 200..299) {
            throw Exception("HTTP ${conn.responseCode} downloading model")
        }
        val total = conn.contentLength.takeIf { it > 0 } ?: -1
        var downloaded = 0L
        var lastPct = -1

        BufferedInputStream(conn.inputStream).use { input ->
            FileOutputStream(destination).use { output ->
                val buffer = ByteArray(8192)
                var count: Int
                while (input.read(buffer).also { count = it } != -1) {
                    output.write(buffer, 0, count)
                    downloaded += count
                    if (total > 0) {
                        val pct = ((downloaded * 100) / total).toInt().coerceIn(0, 100)
                        if (pct != lastPct) {
                            lastPct = pct
                            onProgress(pct)
                        }
                    }
                }
                output.flush()
            }
        }
        conn.disconnect()
    }

    private fun unzip(zipFile: File, targetDir: File) {
        ZipInputStream(BufferedInputStream(zipFile.inputStream())).use { zis ->
            var entry = zis.nextEntry
            val buffer = ByteArray(8192)
            while (entry != null) {
                val outFile = File(targetDir, entry.name)
                if (entry.isDirectory) {
                    outFile.mkdirs()
                } else {
                    outFile.parentFile?.mkdirs()
                    FileOutputStream(outFile).use { fos ->
                        var count: Int
                        while (zis.read(buffer).also { count = it } != -1) {
                            fos.write(buffer, 0, count)
                        }
                    }
                }
                zis.closeEntry()
                entry = zis.nextEntry
            }
        }
    }

    companion object {
        private const val KEY_SELECTED_ENGINE = "selected_speech_engine"
        const val VOSK_MODEL_URL =
            "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"
        const val WHISPER_TINY_URL =
            "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin"
    }
}
