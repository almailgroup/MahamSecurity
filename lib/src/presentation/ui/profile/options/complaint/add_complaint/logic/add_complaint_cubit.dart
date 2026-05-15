import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AddComplaintCubit extends BaseCubit<AddComplaintState> {
  AddComplaintCubit({
    this.args,
    required UserRepository userRepository,
    required TaskRepository taskRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _userRepository = userRepository,
       _taskRepository = taskRepository,
       super(AddComplaintState(args: args));

  final ComplaintResponseData? args;
  final UserRepository _userRepository;
  final TaskRepository _taskRepository;
  final LoadingHandler _loadingHandler;

  void setData({
    required String title,
    required String description,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> taskDocuments,
  }) {
    emit(
      state.copyWith(
        title: ExtraInput.pure(title),
        description: ExtraInput.pure(description),
        selectImageList: selectImageList,
        taskDocuments: taskDocuments,
      ),
    );
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, atleastOneLetter: true)));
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

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  bool isComplaintDataChanged() {
    final original = state.args;
    final titleChanged = original?.subject != state.title.value;
    final descriptionChanged = original?.description != state.description.value;
    final documentsChanged =
        state.selectImageList.any((e) => e is! String) || state.selectImageList.length != original?.documents?.length;
    return titleChanged || descriptionChanged || documentsChanged;
  }

  Future<void> uploadDocuments(List<dynamic> paths) async {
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

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.taskDocuments
        .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
        .map((doc) => doc.id)
        .toList();
    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  Future<void> addComplaint() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (args == null || isComplaintDataChanged()) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      if (uploadList.isNotEmpty) {
        await uploadDocuments(uploadList);
      }
      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _taskRepository.addComplaint(
            subject: state.title.value.trim(),
            description: state.description.value.trim(),
            documents: state.taskDocument ?? [],
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result ?? false) {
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

  Future<void> updateComplaint() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (args == null || isComplaintDataChanged()) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      if (uploadList.isNotEmpty) {
        await uploadDocuments(uploadList);
      }
      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _taskRepository.updateComplaintData(
            complainId: state.args?.id ?? '',
            subject: state.title.value.trim(),
            description: state.description.value.trim(),
            documents: state.taskDocument ?? [],
            removecomplainDocument: state.removeSelectImageList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result ?? false) {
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
}
