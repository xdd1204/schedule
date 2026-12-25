# Called by Javascript using method names, not by Java references.
-keepclassmembers class com.xianming.schedule.** {
    @android.webkit.JavascriptInterface <methods>;
}

# ML Kit 在运行时按类名装载识别器与模型实现，不能被裁掉
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_text** { *; }
-dontwarn com.google.mlkit.**
