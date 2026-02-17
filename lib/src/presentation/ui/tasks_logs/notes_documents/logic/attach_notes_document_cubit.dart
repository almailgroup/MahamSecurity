import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AttachNotesDocumentsCubit extends BaseCubit<AttachNotesDocumentsState> {
  AttachNotesDocumentsCubit({
    this.args,
    this.attachDocumentArgs,
    required TaskRepository taskRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _taskRepository = taskRepository,
       _userRepository = userRepository,
       super(AttachNotesDocumentsState(args: attachDocumentArgs));

  final PayrollResponseData? args;
  final TaskRepository _taskRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  final AttachDocumentArgs? attachDocumentArgs;

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value)));
  }

  Future<void> uploadDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(taskDocument: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setData({
    required List<dynamic> selectImageList,
    required ExtraInput notes,
    required List<DocumentResponseModel> taskDocuments,
  }) {
    emit(state.copyWith(selectImageList: selectImageList, notes: notes, taskDocuments: taskDocuments));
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
    if (!state.isValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    if (isGuardDataEdited()) {
      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();

        if (uploadList.isNotEmpty) {
          await uploadDocuments(uploadList, isEdit: true);
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
        // await removeMultipleFile(path: state.removeSelectImageList as List<String>);
      }

      try {
        final result = await processRequest(
          () => _taskRepository.attachNotesDocuments(
            taskId: taskId,
            scheduleDocument: state.taskDocument,
            scheduleremoveDocument: state.removeSelectImageList,
            notes: state.notes.value,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result != null) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    } else {
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    }
  }

  bool isGuardDataEdited() {
    final original = state.args;

    final noteChanged = state.notes.value != state.args?.notes;
    final documentsChanged =
        state.selectImageList.any((e) => e is! String) ||
        state.selectImageList.length != original?.scheduledTaskDocuments?.length;

    return documentsChanged || noteChanged;
  }
}
