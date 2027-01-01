package com.click.agent

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.click.agent.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var keyStore: SecureKeyStore

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        keyStore = SecureKeyStore(this)
        keyStore.getApiKey()?.let { binding.etApiKey.setText(it) }

        binding.btnSaveKey.setOnClickListener {
            val key = binding.etApiKey.text.toString().trim()
            if (key.isEmpty()) {
                Toast.makeText(this, "Enter a valid Gemini API key", Toast.LENGTH_SHORT).show()
            } else {
                keyStore.saveApiKey(key)
                Toast.makeText(this, "API key saved securely", Toast.LENGTH_SHORT).show()
            }
        }

        // Prominent Allow Permission Dialog for Accessibility Services
        binding.btnAllowAccessibility.setOnClickListener {
            showAccessibilityPermissionDialog()
        }

        // Set Click as Default Voice Assistant
        binding.btnSetDefaultAssistant.setOnClickListener {
            openDefaultAssistantSettings()
        }

        binding.btnMicPermission.setOnClickListener {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.RECORD_AUDIO),
                    REQ_MIC
                )
            } else {
                Toast.makeText(this, "Microphone already allowed", Toast.LENGTH_SHORT).show()
            }
        }

        binding.btnOverlayPermission.setOnClickListener {
            if (!Settings.canDrawOverlays(this)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName")
                )
                startActivity(intent)
            } else {
                Toast.makeText(this, "Floating pill overlay already allowed", Toast.LENGTH_SHORT).show()
            }
        }

        binding.btnTestVoicePill.setOnClickListener {
            val service = ScreenAgentService.instance
            when {
                keyStore.getApiKey() == null -> {
                    Toast.makeText(this, "Save your Gemini API key first", Toast.LENGTH_SHORT).show()
                }
                service == null -> {
                    showAccessibilityPermissionDialog()
                }
                ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED -> {
                    ActivityCompat.requestPermissions(
                        this,
                        arrayOf(Manifest.permission.RECORD_AUDIO),
                        REQ_MIC
                    )
                }
                else -> {
                    moveTaskToBack(true)
                    service.startVoiceListening()
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        val active = ScreenAgentService.instance != null
        binding.tvAccessibilityBadge.text = if (active) "Allowed" else "Off"
        binding.tvAccessibilityBadge.setBackgroundResource(
            if (active) R.drawable.bg_status_active else R.drawable.bg_status_inactive
        )
        binding.tvAccessibilityBadge.setTextColor(
            ContextCompat.getColor(
                this,
                if (active) R.color.click_on_burgundy else R.color.click_burgundy
            )
        )
    }

    private fun showAccessibilityPermissionDialog() {
        AlertDialog.Builder(this)
            .setTitle("Allow Accessibility Access")
            .setMessage(
                "Click needs Android Accessibility Service permission so it can view visible items " +
                    "on your screen and tap, scroll, or type to carry out your spoken commands." +
                    "\n\n" +
                    "Click only reads your screen when you trigger a voice task and never stores " +
                    "your screen data."
            )
            .setNegativeButton("Not Now", null)
            .setPositiveButton("Allow & Open Settings") { _, _ ->
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
            .show()
    }

    private fun openDefaultAssistantSettings() {
        try {
            startActivity(Intent(Settings.ACTION_VOICE_INPUT_SETTINGS))
        } catch (_: Exception) {
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
            } catch (_: Exception) {
                Toast.makeText(
                    this,
                    "Open Settings -> Apps -> Default Apps -> Digital Assistant App",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }

    companion object {
        private const val REQ_MIC = 101
    }
}
