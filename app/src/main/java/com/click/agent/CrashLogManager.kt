package com.click.agent

import android.content.Context
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Persists runtime events and uncaught crash stack traces to app-private storage
 * so users can inspect, copy, or clear debug logs directly inside Click.
 */
object CrashLogManager {

    private const val LOG_FILE = "click_debug_logs.txt"
    private const val MAX_BYTES = 120_000L

    fun installCrashHandler(context: Context) {
        val appContext = context.applicationContext
        val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            val sw = StringWriter()
            throwable.printStackTrace(PrintWriter(sw))
            val nl = System.lineSeparator()
            log(appContext, "CRASH [${thread.name}]: ${throwable.message}" + nl + sw.toString())
            defaultHandler?.uncaughtException(thread, throwable)
        }
    }

    @Synchronized
    fun log(context: Context, message: String) {
        try {
            val file = File(context.filesDir, LOG_FILE)
            if (file.exists() && file.length() > MAX_BYTES) {
                val tail = file.readText().takeLast((MAX_BYTES / 2).toInt())
                file.writeText(tail)
            }
            val ts = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())
            file.appendText("[$ts] $message" + System.lineSeparator())
        } catch (_: Exception) {}
    }

    fun readLogs(context: Context): String {
        return try {
            val file = File(context.filesDir, LOG_FILE)
            if (!file.exists() || file.length() == 0L) {
                "No logs or crashes recorded yet."
            } else {
                file.readText()
            }
        } catch (e: Exception) {
            "Failed to read logs: ${e.message}"
        }
    }

    fun clearLogs(context: Context) {
        try {
            val file = File(context.filesDir, LOG_FILE)
            if (file.exists()) file.writeText("")
        } catch (_: Exception) {}
    }
}
