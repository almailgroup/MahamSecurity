import 'package:common_extensions/common_extensions.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/add_complaint/logic/add_complaint_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class AddComplaintCubit extends BaseCubit<AddComplaintState> {
  AddComplaintCubit({
    this.args,
    required AmazonRepository amazonRepository,
    required TaskRepository taskRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _amazonRepository = amazonRepository,
       _taskRepository = taskRepository,
       super(
         AddComplaintState(
           args: args,
           assignRole: ExtraInput.dirty(_initialAssignRoleValue(args), minLength: 1),
           priority: ExtraInput.dirty(_initialPriorityValue(args), minLength: 1),
         ),
       );

  static String _initialAssignRoleValue(ComplaintResponseData? args) {
    if (args == null) return '';
    return args.assignToRoleData?.roleName ?? args.assignToRoleData?.name ?? '';
  }

  static String _initialPriorityValue(ComplaintResponseData? args) {
    return ComplaintPriority.fromValue(args?.priority).label;
  }

  final ComplaintResponseData? args;
  final AmazonRepository _amazonRepository;
  final TaskRepository _taskRepository;
  final LoadingHandler _loadingHandler;

  void setData({
    required String title,
    required String description,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> taskDocuments,
    required String priority,
  }) {
    emit(
      state.copyWith(
        title: ExtraInput.pure(title),
        description: ExtraInput.pure(description, 5),
        selectImageList: selectImageList,
        taskDocuments: taskDocuments,
        priority: ExtraInput.pure(priority, 1),
      ),
    );
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5)));
  }

  void assignRoleOnChange(String value) {
    emit(state.copyWith(assignRole: ExtraInput.dirty(value, minLength: 1)));
  }

  void onPriorityChanged(String value) {
    emit(state.copyWith(priority: ExtraInput.dirty(value, minLength: 1)));
  }

  int _selectedPriorityValue() {
    return ComplaintPriority.fromLabel(state.priority.value)?.value ?? ComplaintPriority.medium.value;
  }

  Future<void> getComplaintRolesList() async {
    emit(state.copyWith(isRolesLoading: true, rolesLoadFailed: false));
    try {
      final result = await processRequest(_taskRepository.getComplaintRolesList);
      emit(
        state.copyWith(
          complaintRoleList: result ?? const [],
          isRolesLoading: false,
          rolesLoadFailed: result == null,
        ),
      );
      _applyExistingAssignRoleSelection();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isRolesLoading: false, rolesLoadFailed: true));
    }
  }

  String? _selectedAssignToRoleId() {
    return state.complaintRoleList
        .where((role) => role.roleName == state.assignRole.value)
        .map((role) => role.id)
        .firstOrNull;
  }

  void _applyExistingAssignRoleSelection() {
    if (state.args == null) return;

    final existingName = state.args!.assignToRoleData?.roleName ?? '';
    if (existingName.isNotEmpty) {
      emit(state.copyWith(assignRole: ExtraInput.dirty(existingName, minLength: 1)));
      return;
    }

    final roleId = state.args!.assignToRoleId;
    if (roleId == null || roleId.isEmpty) return;

    final role = state.complaintRoleList.firstWhereOrNull((item) => item.id == roleId);
    if (role?.roleName != null && role!.roleName!.isNotEmpty) {
      emit(state.copyWith(assignRole: ExtraInput.dirty(role.roleName!, minLength: 1)));
    }
  }

  String? _originalAssignRoleName() {
    final original = state.args;
    final roleName = original?.assignToRoleData?.roleName ?? original?.assignToRoleData?.name;
    if (roleName != null && roleName.isNotEmpty) return roleName;

    final roleId = original?.assignToRoleId;
    if (roleId == null || roleId.isEmpty) return null;

    return state.complaintRoleList.firstWhereOrNull((role) => role.id == roleId)?.roleName;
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

  void setDocumentsProcessing(bool isProcessing) {
    emit(state.copyWith(isDocumentsProcessing: isProcessing));
  }

  Future<void> processPickedDocuments(List<dynamic> files) async {
    if (files.isEmpty) return;
    addToFiles(files);
    await Future<void>.delayed(Duration.zero);
  }

  bool isComplaintDataChanged() {
    final original = state.args;
    final titleChanged = original?.subject != state.title.value;
    final descriptionChanged = original?.description != state.description.value;
    final documentsChanged =
        state.selectImageList.any((e) => e is! String) || state.selectImageList.length != original?.documents?.length;
    final roleChanged = _originalAssignRoleName() != state.assignRole.value;
    final priorityChanged = ComplaintPriority.fromValue(original?.priority).label != state.priority.value;
    return titleChanged || descriptionChanged || documentsChanged || roleChanged || priorityChanged;
  }

  Future<void> uploadDocuments(List<dynamic> paths) async {
    final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
    final result = await processRequest(
      () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    );
    if (result == null) throw Exception('Failed to upload documents');
    
    final responses = <UploadFileResponse>[];
    for (final file in result) {
      final bytes = await file.xFile?.readAsBytes();
      final fileName = path.basename(file.xFile!.name);
      responses.add(UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: 'document'));
    }
    emit(state.copyWith(taskDocument: responses));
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
      try {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadDocuments(uploadList);
        }
        if (state.removeSelectImageList.isNotEmpty) {
          removeImagesIdListUpdate();
        }

        final assignToRoleId = _selectedAssignToRoleId();
        if (assignToRoleId == null || assignToRoleId.isEmpty) {
          emit(state.copyWith(status: const ProgressStatus.initial()));
          return;
        }

        final result = await processRequest(
          () => _taskRepository.addComplaint(
            subject: state.title.value.trim(),
            description: state.description.value.trim(),
            documents: state.taskDocument ?? [],
            assignToRoleId: assignToRoleId,
            priority: _selectedPriorityValue(),
          ),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );
        if (result ?? false) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        } else {
          emit(state.copyWith(status: const ProgressStatus.initial()));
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
      try {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadDocuments(uploadList);
        }
        if (state.removeSelectImageList.isNotEmpty) {
          removeImagesIdListUpdate();
        }

        final assignToRoleId = _selectedAssignToRoleId();
        if (assignToRoleId == null || assignToRoleId.isEmpty) {
          emit(state.copyWith(status: const ProgressStatus.initial()));
          return;
        }

        final result = await processRequest(
          () => _taskRepository.updateComplaintData(
            complainId: state.args?.id ?? '',
            subject: state.title.value.trim(),
            description: state.description.value.trim(),
            documents: state.taskDocument ?? [],
            removecomplainDocument: state.removeSelectImageList,
            assignToRoleId: assignToRoleId,
            priority: _selectedPriorityValue(),
          ),
          loadingHandler: (_) {},
          throwOnError: true,
        );
        if (result ?? false) {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        } else {
          emit(state.copyWith(status: const ProgressStatus.initial()));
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
