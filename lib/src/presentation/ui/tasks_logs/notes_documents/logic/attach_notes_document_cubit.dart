import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AttachNotesDocumentsCubit extends BaseCubit<AttachNotesDocumentsState> {
  AttachNotesDocumentsCubit({
    this.args,
    this.attachDocumentArgs,
    required TaskRepository taskRepository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _taskRepository = taskRepository,
       _amazonRepository = amazonRepository,
       super(AttachNotesDocumentsState(
         args: attachDocumentArgs,
         taskStatus: attachDocumentArgs?.status ?? TasksStatus.pending.value,
       ));

  final PayrollResponseData? args;
  final TaskRepository _taskRepository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;
  final AttachDocumentArgs? attachDocumentArgs;

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: _notesInput(value, isRequired: state.requiresCompletionDetails)));
  }

  Future<List<UploadFileResponse>> uploadDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      final responses = <UploadFileResponse>[];
      if (result != null) {
        for (final file in result) {
          final bytes = await file.xFile?.readAsBytes();
          final fileName = path.basename(file.xFile!.name);
          final mimeType = lookupMimeType(file.xFile!.path) ?? 'image/jpeg';
          responses.add(UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: mimeType));
        }
      }
      emit(state.copyWith(taskDocument: responses));
      return responses;
    } catch (error) {
      rethrow;
    }
  }

  void setData({
    required List<dynamic> selectImageList,
    required ExtraInput notes,
    required List<DocumentResponseModel> taskDocuments,
    int? taskStatus,
  }) {
    emit(state.copyWith(
      selectImageList: selectImageList,
      notes: notes,
      taskDocuments: taskDocuments,
      taskStatus: taskStatus,
    ));
  }

  void onTaskStatusChanged(int status) {
    final notesRequired = status == TasksStatus.completed.value;
    emit(
      state.copyWith(
        taskStatus: status,
        notes: _notesInput(state.notes.value, isRequired: notesRequired),
      ),
    );
  }

  ExtraInput _notesInput(String value, {required bool isRequired}) {
    return ExtraInput.dirty(value, minLength: 2, maxLength: 255, isRequired: isRequired);
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
    if (photoList[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList);
      removeList.add(photoList[index]);
      emit(state.copyWith(removeSelectImageList: removeList.cast<String>()));
    }

    photoList.removeAt(index);

    emit(state.copyWith(selectImageList: photoList));
  }

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.taskDocuments
        .where((doc) {
          return state.removeSelectImageList.contains(doc.fileUrl);
        })
        .map((doc) => doc.id)
        .toList();
    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  Future<void> attachNotesDocuments({required String taskId}) async {
    if (state.requiresCompletionDetails) {
      final notes = _notesInput(state.notes.value, isRequired: true);
      if (!notes.isValid || !state.hasDocuments) {
        emit(state.copyWith(notes: notes));
        return;
      }
    }
    if (!state.isValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    if (isGuardDataEdited()) {
      try {
        final currentStatus = state.taskStatus;
        final originalStatus = state.args?.status;
        final hasNotes = state.notes.value.trim().isNotEmpty ||
            (state.args?.hasExistingNotes ?? false);
        // Remaining docs in UI after removals — do not use args.scheduledTaskDocuments
        final hasDocs = state.selectImageList.isNotEmpty;

        int type = ScheduleTaskUpdateType.notesDocuments.value;

        if (currentStatus != originalStatus) {
          if (currentStatus == TasksStatus.completed.value) {
            type = ScheduleTaskUpdateType.both.value;
          } else if (currentStatus == TasksStatus.inProgress.value) {
            if (!hasNotes && !hasDocs) {
              type = ScheduleTaskUpdateType.status.value;
            } else {
              type = ScheduleTaskUpdateType.both.value;
            }
          }
        } else {
          type = ScheduleTaskUpdateType.notesDocuments.value;
        }

        List<UploadFileResponse> uploadedDocs = [];
        if (state.selectImageList.isNotEmpty) {
          final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();

          if (uploadList.isNotEmpty) {
            uploadedDocs = await uploadDocuments(uploadList, isEdit: true);
          }
        }

        // Resolve removed document Mongo IDs from local list before any state mutation
        List<dynamic> removeDocumentIds = [];
        if (state.removeSelectImageList.isNotEmpty) {
          removeDocumentIds = state.taskDocuments
              .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
              .map((doc) => doc.id)
              .whereType<String>()
              .toList();
        }

        final noteText = state.notes.value.trim();
        await processRequest(
          () => _taskRepository.attachNotesDocuments(
            taskId: taskId,
            type: type,
            scheduleDocument: uploadedDocs.isNotEmpty ? uploadedDocs : null,
            scheduleremoveDocument: removeDocumentIds.isNotEmpty ? removeDocumentIds : null,
            notes: noteText.isNotEmpty ? noteText : null,
            status: type != ScheduleTaskUpdateType.notesDocuments.value ? state.taskStatus : null,
          ),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );

        ScheduleTaskResponse? updatedTask;
        try {
          updatedTask = await _taskRepository.getScheduledTaskById(scheduledTaskId: taskId);
        } catch (_) {
          // Refresh is best-effort; update already succeeded.
        }
        emit(state.copyWith(status: ProgressStatus.success(updatedTask)));
      } catch (error) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
      }
    } else {
      emit(state.copyWith(status: const ProgressStatus.success(null)));
    }
  }

  bool isGuardDataEdited() {
    final noteChanged = state.notes.value.trim().isNotEmpty;
    final statusChanged = state.taskStatus != state.args?.status;
    final documentsChanged = state.selectImageList.isNotEmpty;

    return documentsChanged || noteChanged || statusChanged;
  }
}
