import 'package:common_extensions/common_extensions.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/add_task/logic/add_task_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

base class AddTaskCubit extends BaseCubit<AddTaskState> {
  AddTaskCubit({
    this.args,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required AmazonRepository amazonRepository,
    required TaskRepository taskRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _amazonRepository = amazonRepository,
       _taskRepository = taskRepository,
       _commonRepository = commonRepository,
       super(AddTaskState(args: args, assigneeType: lockedAssigneeType(args)));

  final TaskResponseData? args;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final AmazonRepository _amazonRepository;
  final TaskRepository _taskRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

  static bool locksAssigneeType(TaskResponseData? args) {
    return args != null && args.id == null && args.moduleType == FormActionType.add.value && args.userType != null;
  }

  static ExtraInput lockedAssigneeType(TaskResponseData? args) {
    if (!locksAssigneeType(args)) return const ExtraInput.pure();
    return ExtraInput.pure(args!.resolvedAssigneeType.label);
  }

  Future<void> initializeEditMode() async {
    final isEdit = args?.moduleType == FormActionType.edit.value;
    final isExtraTask = args?.id != null && args?.moduleType == FormActionType.add.value;
    
    if (!isEdit && !isExtraTask) return;

    final assigneeType = state.selectedAssigneeType ?? args?.resolvedAssigneeType ?? TaskAssigneeType.employee;
    if (assigneeType == TaskAssigneeType.employee) {
      await getGuardList();
      final guardId = args?.guard?.id;
      if (guardId != null && guardId.isNotEmpty) {
        await getActiveSchedules(guardId);
      }
    } else {
      await getSiteSupervisorList();
    }
  }

  Future<void> getGuardList() async {
    emit(state.copyWith(isGuardListLoading: true));
    try {
      final result = await _guardRepository.getGuardList(page: 0);
      final guardLabel = state.isEmployeeAssignee
          ? refreshedGuardLabel(
              guards: result,
              currentLabel: state.assignee.value,
              originalId: state.args?.guardId ?? state.args?.guard?.id,
              originalName: state.args?.guard?.name,
            )
          : null;
      emit(
        state.copyWith(
          guardList: result,
          isGuardListLoading: false,
          assignee: guardLabel == null ? state.assignee : ExtraInput.pure(guardLabel),
        ),
      );
    } catch (error, stackTrace) {
      emit(state.copyWith(isGuardListLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteSupervisorList() async {
    emit(state.copyWith(isSiteListLoading: true));
    try {
      final result = await _siteSupervisorRepository.fetchList(
        page: 0,
        isActive: ActiveStatus.active.value,
      );
      emit(state.copyWith(siteList: result, isSiteListLoading: false));
    } catch (error, stackTrace) {
      emit(state.copyWith(isSiteListLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> getActiveSchedules(String guardId) async {
    emit(state.copyWith(isScheduleListLoading: true, scheduleList: const []));
    try {
      final result = await processRequest(
        () => _taskRepository.getActiveSchedules(guardId: guardId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final schedules = result ?? const [];
      if (schedules.length == 1) {
        onScheduleSelected(schedules.first, scheduleList: schedules, isScheduleListLoading: false);
      } else {
        emit(
          state.copyWith(
            scheduleList: schedules,
            isScheduleListLoading: false,
            clearSelectedSchedule: true,
            selectedScheduleId: '',
            schedule: const ExtraInput.pure('', 2, 10000, false, false),
          ),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(isScheduleListLoading: false));
      handleError(error, stackTrace);
    }
  }

  void setData({
    required String title,
    required String assignee,
    required String assigneeType,
    required String schedule,
    required String startDate,
    required String endDate,
    required String type,
    required String priority,
    required String description,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> taskDocuments,
    List<int> daysOfWeek = const [],
  }) {
    emit(
      state.copyWith(
        title: ExtraInput.pure(title),
        assignee: ExtraInput.pure(assignee),
        assigneeType: ExtraInput.pure(assigneeType),
        schedule: const ExtraInput.pure('', 2, 10000, false, false),
        fromDate: ExtraInput.pure(startDate),
        toDate: ExtraInput.pure(endDate, 2, 10000, false, false),
        taskType: ExtraInput.pure(type),
        priority: ExtraInput.pure(priority),
        description: ExtraInput.pure(description),
        selectImageList: selectImageList,
        taskDocuments: taskDocuments,
        daysOfWeek: daysOfWeek,
      ),
    );
  }

  Future<void> onAssigneeTypeChanged(String value) async {
    final assigneeType = TaskAssigneeType.fromLabel(value);
    emit(
      state.copyWith(
        assigneeType: ExtraInput.dirty(value),
        assignee: const ExtraInput.pure(),
        schedule: const ExtraInput.pure('', 2, 10000, false, false),
        scheduleList: const [],
        clearSelectedSchedule: true,
        selectedScheduleId: '',
        guardList: const [],
        siteList: const [],
        isGuardListLoading: assigneeType == TaskAssigneeType.employee,
        isSiteListLoading: assigneeType == TaskAssigneeType.site,
        isScheduleListLoading: false,
      ),
    );
    if (assigneeType == TaskAssigneeType.employee) {
      await getGuardList();
    } else if (assigneeType == TaskAssigneeType.site) {
      await getSiteSupervisorList();
    }
  }

  Future<void> onAssigneeChanged(String value) async {
    final isEmployee = state.isEmployeeAssignee;
    final isSiteSupervisor = state.isSiteAssignee;
    emit(
      state.copyWith(
        assignee: ExtraInput.dirty(value),
        schedule: const ExtraInput.pure('', 2, 10000, false, false),
        scheduleList: const [],
        clearSelectedSchedule: true,
        selectedScheduleId: '',
        isScheduleListLoading: isEmployee || isSiteSupervisor,
      ),
    );
    if (isEmployee) {
      final selected = findGuardBySelection(state.guardList, value);
      final guardId = selected?.id;
      if (guardId != null && guardId.isNotEmpty) {
        emit(state.copyWith(assignee: ExtraInput.dirty(guardSelectionLabel(selected!, state.guardList))));
        await getActiveSchedules(guardId);
      } else {
        emit(state.copyWith(isScheduleListLoading: false));
        handleError(AppLocalizations.current.selectEmployee, StackTrace.current);
      }
      return;
    }
    if (isSiteSupervisor) {
      final siteSupervisorId = _siteSupervisorIdForLabel(value);
      if (siteSupervisorId != null && siteSupervisorId.isNotEmpty) {
        await getActiveSchedules(siteSupervisorId);
      } else {
        emit(state.copyWith(isScheduleListLoading: false));
      }
    }
  }

  void onScheduleSelected(
    ActiveScheduleResponse schedule, {
    List<ActiveScheduleResponse>? scheduleList,
    bool? isScheduleListLoading,
  }) {
    final scheduleId = schedule.scheduleId?.trim() ?? '';
    emit(
      state.copyWith(
        scheduleList: scheduleList,
        isScheduleListLoading: isScheduleListLoading,
        schedule: ExtraInput.dirty(schedule.label ?? '-', isRequired: true),
        selectedSchedule: schedule,
        selectedScheduleId: scheduleId,
      ),
    );
  }

  void onTaskTypeChanged(String value) {
    final type = TaskType.fromLocalizedLabel(value);
    emit(
      state.copyWith(
        taskType: ExtraInput.dirty(value),
        toDate: type == TaskType.oneTime ? const ExtraInput.pure('', 2, 10000, false, false) : state.toDate,
        daysOfWeek: type == TaskType.weekly ? state.daysOfWeek : const [],
      ),
    );
  }

  void onPriorityChanged(String value) {
    emit(state.copyWith(priority: ExtraInput.dirty(value)));
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5)));
  }

  void onFromDateChanged(String value) {
    final currentToDate = state.toDate.value;

    if (currentToDate.isNotEmpty) {
      try {
        final from = DateFormat('yyyy-MM-dd').parse(value);
        final to = DateFormat('yyyy-MM-dd').parse(currentToDate);
        if (from.isAfter(to)) {
          emit(
            state.copyWith(fromDate: ExtraInput.dirty(value), toDate: const ExtraInput.dirty('', isRequired: false)),
          );
          return;
        }
      } catch (_) {}
    }
    emit(state.copyWith(fromDate: ExtraInput.dirty(value)));
  }

  void onToDateChanged(String value) {
    emit(state.copyWith(toDate: ExtraInput.dirty(value, isRequired: state.showEndDate)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 10)));
  }

  void toggleDayOfWeek(int day) {
    final days = List<int>.from(state.daysOfWeek);
    if (days.contains(day)) {
      days.remove(day);
    } else {
      days.add(day);
    }
    days.sort();
    emit(state.copyWith(daysOfWeek: days));
  }

  void toggleSelectAllDays(bool selectAll) {
    emit(state.copyWith(daysOfWeek: selectAll ? [0, 1, 2, 3, 4, 5, 6] : const []));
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

  String? _selectedGuardId() {
    if (!state.isEmployeeAssignee) return null;
    return resolveSelectedGuardId(
      guards: state.guardList,
      selectedLabel: state.assignee.value,
      originalId: state.args?.guardId ?? state.args?.guard?.id,
      originalName: state.args?.guard?.name,
    );
  }

  String? _siteSupervisorIdForLabel(String label) {
    return state.siteList
        .firstWhereOrNull(
          (item) => siteSupervisorPickerLabel(item) == label || item.name == label || item.email == label,
        )
        ?.id;
  }

  bool isTaskDataEdited({required TaskType taskType}) {
    final original = state.args;
    final guard = original?.guard;
    final timezone = _commonRepository.getCompanyTimeZone();

    final titleChanged = original?.title != state.title.value;
    final guardChanged = (original?.guardId ?? guard?.id) != _selectedGuardId();
    final fromDateChanged = original?.startDate?.convertUtcToZone(timezone) != state.fromDate.value;
    final toDateChanged = original?.endDate?.convertUtcToZone(timezone) != state.toDate.value;
    final descriptionChanged = original?.description != state.description.value;
    final typeChanged = original?.type != taskType;
    final documentsChanged =
        state.selectImageList.any((e) => e is! String) ||
        state.selectImageList.length != original?.taskDocument?.length;

    return titleChanged ||
        guardChanged ||
        fromDateChanged ||
        toDateChanged ||
        typeChanged ||
        descriptionChanged ||
        documentsChanged;
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final responses = <UploadFileResponse>[];
      for (final file in result!) {
        final bytes = await file.xFile?.readAsBytes();
        final fileName = path.basename(file.xFile!.name);
        responses.add(UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: 'document'));
      }
      emit(state.copyWith(taskDocument: responses));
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

    final matchedTaskType = TaskType.fromLocalizedLabel(state.taskType.value);
    final matchedPriority = TaskPriority.fromLabel(state.priority.value);
    final assigneeType = state.selectedAssigneeType;

    if (matchedTaskType == null || matchedPriority == null || assigneeType == null) {
      emit(state.copyWith(status: const ProgressStatus.failed('Invalid form data')));
      return;
    }

    if ((assigneeType == TaskAssigneeType.employee || assigneeType == TaskAssigneeType.site) &&
        state.selectedScheduleId.isEmpty) {
      emit(state.copyWith(status: const ProgressStatus.failed('Schedule is required')));
      return;
    }

    if (assigneeType == TaskAssigneeType.employee && (_selectedGuardId()?.isNotEmpty != true)) {
      final error = AppLocalizations.current.selectEmployee;
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, StackTrace.current);
      return;
    }

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      if (uploadList.isNotEmpty) {
        await uploadLeaveDocuments(uploadList);
      }
    }

    try {
      final result = await processRequest(
        () {
          final isExtraTask = state.args?.id != null && state.args?.moduleType == FormActionType.add.value;
          return _taskRepository.addTask(
            title: state.title.value.trim(),
            userType: assigneeType.userType,
            guardId: assigneeType == TaskAssigneeType.employee
                ? (_selectedGuardId() ?? (isExtraTask ? state.args?.guardId : null))
                : null,
            siteId: assigneeType == TaskAssigneeType.site
                ? (_siteSupervisorIdForLabel(state.assignee.value) ?? (isExtraTask ? state.args?.siteId : null))
                : null,
          scheduleId: assigneeType == TaskAssigneeType.employee || assigneeType == TaskAssigneeType.site
              ? state.selectedScheduleId
              : null,
          type: matchedTaskType.value,
          priority: matchedPriority.value,
          startDate: state.fromDate.value,
          endDate: state.showEndDate ? state.toDate.value : null,
          daysOfWeek: state.showRepeatOn ? state.daysOfWeek : null,
          description: state.description.value.trim(),
          taskDocument: state.taskDocument ?? [],
          removeTaskDocument: const [],
        );
      },
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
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

    final matchedTaskType = TaskType.fromLocalizedLabel(state.taskType.value);
    if (matchedTaskType == null) return;

    if (isTaskDataEdited(taskType: matchedTaskType)) {
      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadLeaveDocuments(uploadList);
        }
      }

      final guardId = _selectedGuardId();
      if (state.isEmployeeAssignee && (guardId == null || guardId.isEmpty)) {
        final error = AppLocalizations.current.selectEmployee;
        emit(state.copyWith(status: ProgressStatus.failed(error)));
        handleError(error, StackTrace.current);
        return;
      }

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
            endDate: state.showEndDate ? state.toDate.value : '',
            description: state.description.value.trim(),
            taskDocument: state.taskDocument ?? [],
            removeTaskDocument: state.removeSelectImageList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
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
