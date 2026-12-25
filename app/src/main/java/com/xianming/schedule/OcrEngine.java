package com.xianming.schedule;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * 端侧中文 OCR：ML Kit bundled 模型，完全离线，不经过任何服务器。
 * 输出每行文字的文本 + 像素包围盒，交给前端做网格重建。
 */
public class OcrEngine {

    private static final int MAX_SIDE = 1800;

    public static class OcrError extends Exception {
        OcrError(String message) { super(message); }
    }

    /** 识别一张图，返回 {ok,width,height,image,lines:[{t,l,tp,r,b}]}。 */
    public static JSONObject recognize(Context context, Uri uri) throws Exception {
        Bitmap bitmap = loadScaled(context, uri);
        if (bitmap == null) throw new OcrError("无法读取这张图片，请换一张试试。");

        TextRecognizer recognizer = TextRecognition.getClient(
                new ChineseTextRecognizerOptions.Builder().build());
        final CountDownLatch done = new CountDownLatch(1);
        final AtomicReference<Text> resultRef = new AtomicReference<>();
        final AtomicReference<Exception> errorRef = new AtomicReference<>();

        try {
            recognizer.process(InputImage.fromBitmap(bitmap, 0))
                .addOnSuccessListener(t -> { resultRef.set(t); done.countDown(); })
                .addOnFailureListener(e -> { errorRef.set(e); done.countDown(); });
            if (!done.await(60, TimeUnit.SECONDS)) throw new OcrError("识别超时，请换一张更清晰的截图。");
        } finally {
            recognizer.close();
        }
        if (errorRef.get() != null) throw new OcrError("识别失败：" + errorRef.get().getMessage());
        Text text = resultRef.get();
        if (text == null) throw new OcrError("识别失败，请重试。");

        JSONArray lines = new JSONArray();
        for (Text.TextBlock block : text.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                android.graphics.Rect box = line.getBoundingBox();
                String content = line.getText();
                if (box == null || content == null || content.trim().isEmpty()) continue;
                lines.put(new JSONObject()
                        .put("t", content.trim())
                        .put("l", box.left).put("tp", box.top)
                        .put("r", box.right).put("b", box.bottom));
            }
        }

        return new JSONObject()
                .put("ok", true)
                .put("width", bitmap.getWidth())
                .put("height", bitmap.getHeight())
                .put("image", toDataUrl(bitmap))
                .put("lines", lines);
    }

    /** 读图并按长边缩放；同时按 EXIF 摆正方向，否则拍歪的图会被"躺着"识别。 */
    private static Bitmap loadScaled(Context context, Uri uri) throws Exception {
        BitmapFactory.Options probe = new BitmapFactory.Options();
        probe.inJustDecodeBounds = true;
        try (InputStream in = openStream(context, uri)) {
            BitmapFactory.decodeStream(in, null, probe);
        }
        if (probe.outWidth <= 0 || probe.outHeight <= 0) return null;

        int sample = 1;
        int longest = Math.max(probe.outWidth, probe.outHeight);
        while (longest / sample > MAX_SIDE * 2) sample *= 2;

        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        Bitmap bitmap;
        try (InputStream in = openStream(context, uri)) {
            bitmap = BitmapFactory.decodeStream(in, null, opts);
        }
        if (bitmap == null) return null;

        int rotation = readRotation(context, uri);
        if (rotation != 0) {
            Matrix matrix = new Matrix();
            matrix.postRotate(rotation);
            Bitmap rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
            if (rotated != bitmap) bitmap.recycle();
            bitmap = rotated;
        }

        int w = bitmap.getWidth(), h = bitmap.getHeight();
        int big = Math.max(w, h);
        if (big > MAX_SIDE) {
            float scale = MAX_SIDE / (float) big;
            Bitmap scaled = Bitmap.createScaledBitmap(bitmap,
                    Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), true);
            if (scaled != bitmap) bitmap.recycle();
            bitmap = scaled;
        }
        return bitmap;
    }

    private static InputStream openStream(Context context, Uri uri) throws Exception {
        InputStream in = context.getContentResolver().openInputStream(uri);
        return in != null ? in : new java.net.URL(uri.toString()).openStream();
    }

    private static int readRotation(Context context, Uri uri) {
        try (InputStream in = openStream(context, uri)) {
            ExifInterface exif = new ExifInterface(in);
            int orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            switch (orientation) {
                case ExifInterface.ORIENTATION_ROTATE_90: return 90;
                case ExifInterface.ORIENTATION_ROTATE_180: return 180;
                case ExifInterface.ORIENTATION_ROTATE_270: return 270;
                default: return 0;
            }
        } catch (Exception e) {
            return 0;
        }
    }

    private static String toDataUrl(Bitmap bitmap) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.JPEG, 82, out);
        return "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP);
    }
}
