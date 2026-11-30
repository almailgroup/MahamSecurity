import 'dart:io';
import 'package:common_extensions/common_extensions.dart';
import 'package:dio/dio.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:injectable/injectable.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/aws_media_model.dart';
import 'package:security_saas/src/utils/log.dart';

@lazySingleton
class AmazonRepository {
  const AmazonRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<List<Files>> uploadUserImagesToS3({required List<XFile> images, required String folderType}) async {
    final dio = Dio();
    final List<Files> uploadedFiles = [];

    /// 1️⃣ Convert images to WebP BEFORE upload
    // final webpImages = <XFile>[];
    // for (final image in images) {
    //   final webp = await convertImageToWebp(image);
    //   if (webp != null) webpImages.add(webp);
    // }

    // if (webpImages.isNullOrEmpty) return uploadedFiles;

    /// 2️⃣ Prepare payload (WEBP)
    final filesPayload = images.map((image) {
      final mimeType = lookupMimeType(image.path);
      return {
        'fileName': image.name, // .webp
        'fileType': mimeType ?? 'image/webp',
        'folderName': folderType,
      };
    }).toList();

    /// 3️⃣ Get presigned URLs
    final presignedFiles = await _apiClientService.getUploadSignedUrl(filesPayload);

    /// 4️⃣ Upload WebP images
    for (int i = 0; i < presignedFiles.length; i++) {
      final fileInfo = presignedFiles[i];
      final file = File(images[i].path);
      final bytes = await file.readAsBytes();
      final mimeType = lookupMimeType(file.path) ?? 'image/webp';

      await dio.put<dynamic>(
        fileInfo.preSignedUrl!,
        data: bytes,
        options: Options(headers: {'Content-Type': mimeType, 'Content-Length': bytes.length}),
      );

      fileInfo.xFile = XFile(images[i].path);
      fileInfo.thumbnail = await _thumbnailFor(fileInfo.filename, mimeType);

      uploadedFiles.add(fileInfo);
    }

    return uploadedFiles;
  }

  Future<List<Files>> uploadUserFilesToS3({required List<XFile> files, required String folderType}) async {
    final dio = Dio();
    final List<Files> uploadedFiles = [];

    if (files.isNullOrEmpty) return uploadedFiles;

    /// 1️⃣ Smartly Convert images to WebP BEFORE upload, skip for PDFs/Docs
    final processedFiles = <XFile>[];
    for (final file in files) {
      final mimeType = lookupMimeType(file.path);
      if (mimeType != null && mimeType.startsWith('image/')) {
        final webp = await convertImageToWebp(file);
        processedFiles.add(webp ?? file);
      } else {
        processedFiles.add(file); // add non-images (like pdfs) as is
      }
    }

    /// 2️⃣ Prepare payload with actual mime types
    final filesPayload = processedFiles.map((file) {
      final mimeType = lookupMimeType(file.path);
      return {
        'fileName': file.name,
        'fileType': mimeType ?? 'application/octet-stream',
        'folderName': folderType,
      };
    }).toList();

    /// 3️⃣ Get presigned URLs
    final presignedFiles = await _apiClientService.getUploadSignedUrl(filesPayload);

    /// 4️⃣ Upload files
    for (int i = 0; i < presignedFiles.length; i++) {
      final fileInfo = presignedFiles[i];
      final file = File(processedFiles[i].path);
      final bytes = await file.readAsBytes();
      final mimeType = lookupMimeType(file.path) ?? 'application/octet-stream';

      await dio.put<dynamic>(
        fileInfo.preSignedUrl!,
        data: bytes,
        options: Options(headers: {'Content-Type': mimeType, 'Content-Length': bytes.length}),
      );

      fileInfo.xFile = XFile(processedFiles[i].path);
      try {
        fileInfo.thumbnail = await _thumbnailFor(fileInfo.filename, mimeType);
      } catch (error) {
        Log.error('Thumbnail error: $error');
        fileInfo.thumbnail = null;
      }
      uploadedFiles.add(fileInfo);
    }

    return uploadedFiles;
  }

  Future<void> deleteUploadedFiles(List<String> fileKeys) async {
    final keys = fileKeys.map((key) => key.trim()).where((key) => key.isNotEmpty).toSet().toList();
    if (keys.isEmpty) return;
    try {
      await _apiClientService.deleteFile(keys);
    } catch (error) {
      Log.error('S3 delete error: $error');
    }
  }

  Future<String?> _thumbnailFor(String? fileKey, String mimeType) async {
    if (fileKey == null || fileKey.isEmpty) return null;
    final needsThumbnail = mimeType.startsWith('image/') || mimeType.startsWith('video/');
    if (!needsThumbnail || fileKey.contains('/thumbnail/')) return null;
    try {
      return await _apiClientService.generateS3Thumbnail(fileKey);
    } catch (error) {
      Log.error('Thumbnail error: $error');
      return null;
    }
  }

  Future<XFile?> convertImageToWebp(XFile image, {int quality = 95, int minWidth = 1920, int minHeight = 1920}) async {
    try {
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final targetPath = path.join(
        path.dirname(image.path),
        '${path.basenameWithoutExtension(image.path)}_$timestamp.webp',
      );

      final result = await FlutterImageCompress.compressAndGetFile(
        image.path,
        targetPath,
        format: CompressFormat.webp,
        quality: quality,
        minWidth: minWidth,
        minHeight: minHeight,
        keepExif: false,
      );

      if (result == null) {
        throw Exception('WebP conversion failed');
      }

      return XFile(result.path);
    } catch (e) {
      Log.error('WebP error: $e');
      return image; // fallback to original file if compression fails
    }
  }
}
