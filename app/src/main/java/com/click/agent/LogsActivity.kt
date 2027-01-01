package com.click.agent

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.click.agent.databinding.ActivityLogsBinding

class LogsActivity : AppCompatActivity() {

    private lateinit var binding: ActivityLogsBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityLogsBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.btnBack.setOnClickListener { finish() }

        binding.btnRefreshLogs.setOnClickListener {
            refreshLogs()
        }

        binding.btnCopyLogs.setOnClickListener {
            val text = CrashLogManager.readLogs(this)
            val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("Click Debug Logs", text))
            Toast.makeText(this, "Logs copied", Toast.LENGTH_SHORT).show()
        }

        binding.btnClearLogs.setOnClickListener {
            CrashLogManager.clearLogs(this)
            refreshLogs()
            Toast.makeText(this, "Logs cleared", Toast.LENGTH_SHORT).show()
        }

        refreshLogs()
    }

    private fun refreshLogs() {
        binding.tvLogsContent.text = CrashLogManager.readLogs(this)
    }
}
