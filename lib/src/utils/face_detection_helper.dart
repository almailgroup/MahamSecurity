import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:path/path.dart' as path;
import 'package:path_provider/path_provider.dart';

/// Native face detection via [MethodChannel] `face_detection` (Android/iOS).
class FaceDetectionHelper {
  FaceDetectionHelper._();

  static const MethodChannel _channel = MethodChannel('face_detection');

  /// Returns true when at least one face is detected in the image at [imagePath].
  static Future<bool> imageContainsFace(String imagePath) async {
    if (imagePath.isEmpty) {
      return false;
    }

    final targetPath =
        '${await tempDirectory()}${Platform.pathSeparator}${path.basenameWithoutExtension(imagePath)}_compress${path.extension(imagePath)}';
    // final compressedFile = await FlutterImageCompress().compressImage(File(imagePath));
    final compressedFile = await FlutterImageCompress.compressAndGetFile(
      imagePath,
      targetPath,
      format: CompressFormat.jpeg,
      quality: 90,
      keepExif: false,
    );
    final finalPath = compressedFile?.path ?? imagePath;
    return await _channel.invokeMethod<bool>('detectFaceInImage', {'filePath': finalPath}) ?? false;
  }
}

Future<String> tempDirectory() async {
  final directory = await getTemporaryDirectory();
  return _checkAndCreateDir(directory);
}

Future<String> _checkAndCreateDir(Directory directory) async {
  bool hasExisted = await directory.exists();
  if (!hasExisted) directory.create();
  return directory.path;
}
