import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/announcement_repository.dart';
import 'package:security_saas/src/data/services/network/request/announcement_request.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/add/logic/add_announcement_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

base class AddAnnouncementCubit extends BaseCubit<AddAnnouncementState> {
  AddAnnouncementCubit({
    this.args,
    required AnnouncementRepository announcementRepository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
  }) : _announcementRepository = announcementRepository,
       _amazonRepository = amazonRepository,
       _loadingHandler = loadingHandler,
       super(_initialState(args)) {
    fetchRoles();
    for (final code in newsFormLanguageCodes) {
      state.contents[code]!.quillController.changes.listen((_) => _onDescriptionChanged(code));
    }
  }

  final NewsData? args;
  final AnnouncementRepository _announcementRepository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;

  static NewsLanguageContentInput _buildContentInput({required String title, required String description}) {
    if (description.isEmpty) {
      return NewsLanguageContentInput(title: ExtraInput.pure(title));
    }
    final delta = HtmlToDelta().convert(description, transformTableAsEmbed: false);
    final document = quill.Document.fromDelta(delta);
    final controller = quill.QuillController(document: document, selection: const TextSelection.collapsed(offset: 0));
    final plainText = document.toPlainText().trim();
    return NewsLanguageContentInput(
      title: ExtraInput.pure(title),
      description: ExtraInput.pure(plainText),
      quillController: controller,
    );
  }

  static AddAnnouncementState _initialState(NewsData? args) {
    if (args == null) return AddAnnouncementState();

    final contents = <String, NewsLanguageContentInput>{
      for (final code in newsFormLanguageCodes)
        code: _buildContentInput(title: args.title[code] ?? '', description: args.description[code] ?? ''),
    };
    final targetType =
        UserType.values.firstWhereOrNull((element) => element.value == args.targetType) ?? UserType.company;
    final selectedRoleIds = args.roleCodes.contains(allRolesId) ? const [allRolesId] : const <String>[];

    return AddAnnouncementState(
      args: args,
      contents: contents,
      targetType: targetType,
      selectedRoleIds: selectedRoleIds,
      existingDocuments: args.document,
      selectImageList: args.document.map((e) => e.fileUrl ?? '').where((e) => e.isNotEmpty).toList(),
    );
  }

  void onTitleChanged(String languageCode, String value) {
    final contents = Map<String, NewsLanguageContentInput>.from(state.contents);
    final current = contents[languageCode]!;
    contents[languageCode] = current.copyWith(
      title: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5, maxLength: 150),
    );
    emit(state.copyWith(contents: contents));
  }

  void _onDescriptionChanged(String languageCode) {
    final contents = Map<String, NewsLanguageContentInput>.from(state.contents);
    final current = contents[languageCode]!;
    final plainText = current.quillController.document.toPlainText().trim();
    contents[languageCode] = current.copyWith(
      description: ExtraInput.dirty(plainText, atleastOneLetter: true, minLength: 10, maxLength: 5000),
    );
    emit(state.copyWith(contents: contents));
  }

  void onTargetTypeChanged(UserType targetType) {
    if (targetType == state.targetType) return;
    emit(state.copyWith(targetType: targetType));
    if (targetType == UserType.company && state.rolesList.isEmpty && !state.rolesLoading) {
      fetchRoles();
    }
  }

  void onRolesChanged(List<String> roleIds) {
    if (roleIds.contains(allRolesId)) {
      emit(state.copyWith(selectedRoleIds: const [allRolesId]));
      return;
    }
    emit(state.copyWith(selectedRoleIds: roleIds));
  }

  Future<void> fetchRoles() async {
    emit(state.copyWith(rolesLoading: true));
    try {
      final result = await processRequest(_announcementRepository.getAnnouncementRoles);
      emit(state.copyWith(rolesLoading: false, rolesList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(rolesLoading: false));
      handleError(error, stackTrace);
    }
  }

  void removeFile(int index) {
    final list = List<dynamic>.from(state.selectImageList);
    if (list[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList)..add(list[index]);
      emit(state.copyWith(removeSelectImageList: removeList));
    }
    list.removeAt(index);
    emit(state.copyWith(selectImageList: list));
  }

  void addToFiles(List<dynamic> paths) {
    emit(state.copyWith(selectImageList: List<dynamic>.from(state.selectImageList)..addAll(paths)));
  }

  void setDocumentsProcessing(bool isProcessing) {
    emit(state.copyWith(isDocumentsProcessing: isProcessing));
  }

  Future<void> processPickedDocuments(List<dynamic> files) async {
    if (files.isEmpty) return;
    addToFiles(files);
    await Future<void>.delayed(Duration.zero);
  }

  Future<List<UploadFileResponse>> _uploadDocuments(List<dynamic> paths) async {
    final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
    final result = await processRequest(
      () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'announcement'),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    );
    if (result == null) throw Exception('Failed to upload documents');

    final responses = <UploadFileResponse>[];
    for (final file in result) {
      final bytes = await file.xFile?.readAsBytes();
      final fileName = path.basename(file.xFile!.name);
      responses.add(
        UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: file.type ?? 'document'),
      );
    }
    return responses;
  }

  List<String>? _resolveRoleCodes() {
    if (state.targetType != UserType.company) return null;
    if (state.selectedRoleIds.contains(allRolesId)) return const [allRolesId];
    return state.rolesList
        .where((role) => state.selectedRoleIds.contains(role.id))
        .map((role) => role.roleCode ?? role.id)
        .toList();
  }

  Future<void> submit() async {
    if (!state.isValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final newDocumentPaths = state.selectImageList.where((e) => e is! String).toList();
      final uploadedResponses = newDocumentPaths.isEmpty
          ? <UploadFileResponse>[]
          : await _uploadDocuments(newDocumentPaths);

      final keptExistingDocs = state.existingDocuments
          .where((doc) => state.selectImageList.contains(doc.fileUrl))
          .map(
            (doc) => AnnouncementDocumentRequest(
              fileUrl: doc.fileUrl ?? '',
              name: doc.name,
              fileType: doc.fileType,
              fileSize: doc.fileSize,
              thumbnail: doc.thumbnail?.toString(),
            ),
          );
      final newDocs = uploadedResponses.map(
        (file) => AnnouncementDocumentRequest(
          fileUrl: file.path ?? file.fileUrl ?? '',
          name: file.name,
          fileType: file.type,
          fileSize: file.size,
          thumbnail: file.thumbnail,
        ),
      );

      final titlePayload = <String, String>{};
      final descriptionPayload = <String, String>{};
      for (final code in newsFormLanguageCodes) {
        final content = state.contents[code]!;
        titlePayload[code] = content.title.value.trim();
        final deltaJson = content.quillController.document.toDelta().toJson();
        final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
        descriptionPayload[code] = converter.convert();
      }

      final request = AnnouncementRequest(
        announcementId: state.args?.id,
        title: titlePayload,
        description: descriptionPayload,
        targetType: state.targetType.value,
        roleCodes: _resolveRoleCodes(),
        document: [...keptExistingDocs, ...newDocs],
      );

      final result =
          await processRequest(
            () => _announcementRepository.addOrUpdateAnnouncement(request),
            loadingHandler: _loadingHandler.handleLoading,
            throwOnError: true,
          ) ??
          false;
      if (result) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(status: const ProgressStatus.initial()));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    for (final content in state.contents.values) {
      content.quillController.dispose();
    }
    return super.close();
  }
}
