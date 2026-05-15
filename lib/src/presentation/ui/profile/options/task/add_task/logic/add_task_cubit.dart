import 'package:common_extensions/common_extensions.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AddTaskCubit extends BaseCubit<AddTaskState> {
  AddTaskCubit({
    this.args,
    required GuardRepository guardRepository,
    required UserRepository userRepository,
    required TaskRepository taskRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _userRepository = userRepository,
       _taskRepository = taskRepository,
       _commonRepository = commonRepository,
       super(AddTaskState(args: args));

  final TaskResponseData? args;
  final GuardRepository _guardRepository;
  final UserRepository _userRepository;
  final TaskRepository _taskRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

  Future<void> getGuardList() async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardList(page: 1),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(guardList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setData({
    required String title,
    required String guard,
    required String startDate,
    required String endDate,
    required String type,
    required String description,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> taskDocuments,
  }) {
    emit(
      state.copyWith(
        title: ExtraInput.pure(title),
        guard: ExtraInput.pure(guard),
        fromDate: ExtraInput.pure(startDate),
        toDate: ExtraInput.pure(endDate),
        taskType: ExtraInput.pure(type.toLowerCase().capitalize),
        description: ExtraInput.pure(description),
        selectImageList: selectImageList,
        taskDocuments: taskDocuments,
      ),
    );
  }

  void onGuardChanged(String value) {
    emit(state.copyWith(guard: ExtraInput.dirty(value)));
  }

  void onTaskTypeChanged(String value) {
    emit(state.copyWith(taskType: ExtraInput.dirty(value)));
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onFromDateChanged(String value) {
    final currentToDate = state.toDate.value;

    if (currentToDate.isNotEmpty) {
      try {
        final from = DateFormat('yyyy-MM-dd').parse(value);
        final to = DateFormat('yyyy-MM-dd').parse(currentToDate);
        if (from.isAfter(to)) {
          emit(
            state.copyWith(
              fromDate: ExtraInput.dirty(value),
              toDate: const ExtraInput.dirty(''), // clear toDate
            ),
          );
          return;
        }
      } catch (_) {}
    }
    emit(state.copyWith(fromDate: ExtraInput.dirty(value)));
  }

  void onToDateChanged(String value) {
    emit(state.copyWith(toDate: ExtraInput.dirty(value)));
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

  bool isTaskDataEdited({required TaskType taskType}) {
    final original = state.args;
    final guard = original?.guard;
    final timezone = _commonRepository.getCompanyTimeZone();

    final titleChanged = original?.title != state.title.value;

    final guardChanged = guard?.name != state.guard.value;

    final fromDateChanged = original?.startDate?.convertUtcToZone(timezone) != state.fromDate.value;

    final toDateChanged = original?.endDate?.convertUtcToZone(timezone) != state.toDate.value;

    final descriptionChanged = original?.description != state.description.value;

    final typeChanged = original?.type != taskType;

    final documentsChanged =
        state.selectImageList.any((e) => e is! String) ||
        state.selectImageList.length != original?.taskDocument?.length;

    final result =
        titleChanged ||
        guardChanged ||
        fromDateChanged ||
        toDateChanged ||
        typeChanged ||
        descriptionChanged ||
        documentsChanged;

    return result;
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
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

  Future<void> addTask() async {
    if (!state.isValid) {
      return;
    }

    emit(state.copyWith(status: const ProgressStatus.processing()));

    // Match TaskType
    final matchedTaskType = TaskType.values.firstWhereOrNull(
      (e) => e.name.toLowerCase() == state.taskType.value.toLowerCase(),
    );

    // Upload documents if any
    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    } else {}

    // Get guardId
    final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

    try {
      final result = await processRequest(
        () => _taskRepository.addTask(
          title: state.title.value.trim(),
          guardId: guardId ?? '',
          description: state.description.value.trim(),
          type: matchedTaskType?.value,
          startDate: state.fromDate.value,
          endDate: state.toDate.value,
          taskDocument: state.taskDocument ?? [],
          removeTaskDocument: [],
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
  }

  Future<void> updateTask() async {
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    final matchedTaskType = TaskType.values.firstWhere(
      (e) => e.name.toLowerCase() == state.taskType.value.toLowerCase(),
    );

    if (isTaskDataEdited(taskType: matchedTaskType)) {
      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadLeaveDocuments(uploadList);
        }
      }

      final guardId = state.guardList.firstWhere((e) => e.name == state.guard.value).id;

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _taskRepository.updateTask(
            taskId: state.args?.id ?? '',
            title: state.title.value.trim(),
            guardId: guardId ?? '',
            type: matchedTaskType.value!,
            startDate: state.fromDate.value,
            endDate: state.toDate.value,
            description: state.description.value.trim(),
            taskDocument: state.taskDocument ?? [],
            removeTaskDocument: state.removeSelectImageList,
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
