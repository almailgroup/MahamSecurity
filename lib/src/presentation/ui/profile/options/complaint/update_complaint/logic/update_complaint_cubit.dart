import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/update_complaint/logic/update_complaint_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class UpdateComplaintCubit extends BaseCubit<UpdateComplaintState> {
  UpdateComplaintCubit({
    this.args,
    required AmazonRepository amazonRepository,
    required TaskRepository taskRepository,
    required LoadingHandler loadingHandler,
  }) : _loadingHandler = loadingHandler,
       _amazonRepository = amazonRepository,
       _taskRepository = taskRepository,
       super(UpdateComplaintState(args: args));

  final ComplaintResponseData? args;
  final AmazonRepository _amazonRepository;
  final TaskRepository _taskRepository;
  final LoadingHandler _loadingHandler;

  void setData({
    required String complaintStatus,
    required String reply,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> taskDocuments,
  }) {
    emit(
      state.copyWith(
        complaintStatus: ExtraInput.pure(complaintStatus),
        reply: ExtraInput.pure(reply),
        selectImageList: selectImageList,
        taskDocuments: taskDocuments,
      ),
    );
  }

  void onReplyChanged(String value) {
    emit(state.copyWith(reply: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onComplaintStatusChanged(String value) {
    emit(state.copyWith(complaintStatus: ExtraInput.dirty(value)));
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

    final statusChanged = original?.status?.getLocalizedValue().toLowerCase() != state.complaintStatus.value.toLowerCase();
    final replyChanged = original?.reply?.toLowerCase() != state.reply.value.toLowerCase();

    final documentsChanged =
        state.selectImageList.any((e) => e is! String) ||
        state.selectImageList.length != original?.replyDocuments?.length;

    final result = replyChanged || documentsChanged || statusChanged;

    return result;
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

  Future<void> updateComplaint(VoidCallback onTap) async {
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    final matchComplaintStatus = ComplaintStatus.values.firstWhere(
      (e) => e.getLocalizedValue().toLowerCase() == state.complaintStatus.value.toLowerCase(),
    );

    if (isComplaintDataChanged()) {
      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadLeaveDocuments(uploadList);
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }

      try {
        final result = await processRequest(
          () => _taskRepository.updateComplaint(
            complainId: state.args?.id ?? '',
            status: matchComplaintStatus.value,
            reply: state.reply.value.trim(),
            replyDocument: state.taskDocument ?? [],
            removereplyDocument: state.removeSelectImageList,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );

        if (result ?? false) {
          EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
          onTap.call();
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
