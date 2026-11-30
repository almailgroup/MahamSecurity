import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:open_file/open_file.dart';
import 'package:path_provider/path_provider.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/log.dart';

class ExportService {
  ExportService(this._appEnvironment, this._localStorageService) {
    _dio = Dio(
      BaseOptions(
        baseUrl: _appEnvironment.apiBaseUrl,
        connectTimeout: const Duration(minutes: 1),
        receiveTimeout: const Duration(minutes: 1),
      ),
    );
  }

  final AppEnvironment _appEnvironment;
  final LocalStorageService _localStorageService;
  late final Dio _dio;
  final FlutterLocalNotificationsPlugin _notificationsPlugin = FlutterLocalNotificationsPlugin();

  Future<String> downloadFile({
    required String endpoint,
    required Map<String, dynamic> queryParameters,
    required String fileNamePrefix,
    required ExportType exportType,
  }) async {
    try {
      final token = _localStorageService.sessionToken;
      
      final Map<String, dynamic> headers = {
        'Authorization': 'Bearer $token',
        'env': 'test', // Depending on your app's header requirement
        'lang': _localStorageService.languageCode ?? 'en',
      };

      final response = await _dio.get<List<int>>(
        endpoint,
        options: Options(
          headers: headers,
          responseType: ResponseType.bytes,
        ),
        queryParameters: queryParameters,
      );

      final directory = Platform.isAndroid
          ? Directory('/storage/emulated/0/Download/Security-Saas')
          : await getApplicationDocumentsDirectory();

      if (!await directory.exists()) {
        await directory.create(recursive: true);
      }
      
      final extension = exportType == ExportType.pdf ? 'pdf' : 'xlsx';
      final now = DateTime.now();
      final timestamp = '${now.year}${now.month.toString().padLeft(2, '0')}${now.day.toString().padLeft(2, '0')}${now.hour.toString().padLeft(2, '0')}${now.minute.toString().padLeft(2, '0')}${now.second.toString().padLeft(2, '0')}';
      final fileName = '$fileNamePrefix-$timestamp.$extension';
      final filePath = '${directory.path}/$fileName';
      final file = File(filePath);

      await file.writeAsBytes(response.data as List<int>, flush: true);
      Log.info('====== FILE DOWNLOADED SUCCESSFULLY AT: $filePath ======');

      if (response.statusCode == 200) {
        await _showDownloadNotification(fileName, filePath);
        return filePath;
      } else {
        throw Exception('Failed to download file with status: ${response.statusCode}');
      }
    } catch (error, stackTrace) {
      Log.error('ExportService.downloadFile error: $error\n$stackTrace');
      rethrow;
    }
  }

  Future<void> _showDownloadNotification(String fileName, String filePath) async {
    const androidDetails = AndroidNotificationDetails(
      'security-saas-notifications',
      'General Notifications',
      icon: '@drawable/ic_notification',
      importance: Importance.max,
      priority: Priority.high,
    );
    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentSound: true,
    );
    final notificationDetails = const NotificationDetails(android: androidDetails, iOS: iosDetails);

    final payload = {
      'notificationType': NotificationType.localDownload.value.toString(),
      'filePath': filePath,
    };

    await _notificationsPlugin.show(
      filePath.hashCode,
      'Download Complete',
      'File saved: $fileName',
      notificationDetails,
      payload: jsonEncode(payload),
    );
  }

  static Future<void> openDownloadedFile(String filePath) async {
    final result = await OpenFile.open(filePath);
    if (result.type == ResultType.noAppToOpen) {
      final dirPath = File(filePath).parent.path;
      await OpenFile.open(dirPath);
    }
  }
}
