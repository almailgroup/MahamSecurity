import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/task_request.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';

final class TaskRepository extends BaseRepository {
  TaskRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<TaskResponseData>> getTaskList({required int page}) async {
    try {
      final response = await _apiClientService.getTaskList(PaginationRequest(page: page));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteTask({required String taskId}) async {
    try {
      await _apiClientService.deleteTask(TaskRequest(taskId: taskId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addTask({
    required String title,
    required String guardId,
    required int type,
    required String startDate,
    required String endDate,
    required String description,
    required List<UploadFileResponse> taskDocument,
    required List<String> removeTaskDocument,
  }) async {
    try {
      await _apiClientService.addUpdateTask(
        TaskRequest(
          title: title,
          guardId: guardId,
          type: type,
          startDate: startDate,
          endDate: endDate,
          description: description,
          taskDocument: taskDocument,
          removeTaskDocument: removeTaskDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateTask({
    required String taskId,
    required String title,
    required String guardId,
    required int type,
    required String startDate,
    required String endDate,
    required String description,
    required List<UploadFileResponse> taskDocument,
    required List<dynamic> removeTaskDocument,
  }) async {
    try {
      await _apiClientService.addUpdateTask(
        TaskRequest(
          taskId: taskId,
          title: title,
          guardId: guardId,
          type: type,
          startDate: startDate,
          endDate: endDate,
          description: description,
          taskDocument: taskDocument,
          removeTaskDocument: removeTaskDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
