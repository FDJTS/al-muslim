package io.github.fut0r.almuslim;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** One user-selected document at a time. No directory access or persistent grants. */
@CapacitorPlugin(name = "NativeExports")
public class NativeExportsPlugin extends Plugin {
    private ActivityResultLauncher<Intent> picker;
    private PluginCall pending;

    @Override
    public void load() {
        // Keep the backup out of saved activity state and intent extras.
        picker = bridge.registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            PluginCall call = pending;
            pending = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK) {
                complete(call, false);
                return;
            }
            Uri uri = result.getData() == null ? null : result.getData().getData();
            if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
                call.reject("Invalid document destination");
                return;
            }
            execute(() -> write(call, uri));
        });
    }

    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename", "");
        String text = call.getString("text", "");
        if (!filename.matches("(al-muslim-backup\\.json|errors\\.json|prayers-[0-9]{4}\\.csv)") ||
                text.isEmpty() || text.getBytes(StandardCharsets.UTF_8).length > 8_000_000) {
            call.reject("Invalid export");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(filename.endsWith(".csv") ? "text/csv" : "application/json")
            .putExtra(Intent.EXTRA_TITLE, filename);
        bridge.executeOnMainThread(() -> {
            if (pending != null) {
                call.reject("Another export is active");
                return;
            }
            pending = call;
            try {
                picker.launch(intent);
            } catch (RuntimeException error) {
                pending = null;
                call.reject("Picker unavailable");
            }
        });
    }

    private void write(PluginCall call, Uri uri) {
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IOException();
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException error) {
            call.reject("Document write failed");
            return;
        }
        complete(call, true);
    }

    private static void complete(PluginCall call, boolean saved) {
        JSObject result = new JSObject();
        result.put("saved", saved);
        call.resolve(result);
    }
}
