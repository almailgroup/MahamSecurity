import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';

final class NotificationRepository extends BaseRepository {
  NotificationRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<NotificationData>> getNotificationList({required int page}) async {
    try {
      final response = await _apiClientService.getNotification(PaginationRequest(page: page));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> readSingleNotification({required String notificationId}) async {
    try {
      await _apiClientService.readSingleNotification(notificationId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> readAllNotification() async {
    try {
      await _apiClientService.readAllNotification();
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteSingleNotification({required String notificationId}) async {
    try {
      await _apiClientService.deleteSingleNotification(notificationId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteAllNotification() async {
    try {
      await _apiClientService.deleteAllNotification();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
