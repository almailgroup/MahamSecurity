import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';

base class PenaltyListBloc extends PaginationListBloc<PenaltyModel> {
  PenaltyListBloc(
    super.initialState, {
    required PenaltyRepository repository,
    required AmazonRepository amazonRepository,
    required this.loadingHandler,
  }) : _repository = repository,
       _amazonRepository = amazonRepository {
    on<SearchPenaltyList>(_onSearch);
    on<DebouncedSearchPenaltyList>(_performSearch);
    on<ApplyPenaltyFilter>(_onApplyFilter);
    on<ClearPenaltyFilters>(_onClearFilters);
    on<UpdatePenaltyItem>(_onUpdateItem);
    on<ExportPenaltyListEvent>(_exportPenaltyList);
  }

  final PenaltyRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler loadingHandler;

  PenaltyRepository get repository => _repository;

  Timer? _debounce;
  String? search;
  int? statusFilter;

  /// Comma-separated statuses, for example `PENDING,APPROVED` on payroll review.
  String? statusesFilter;
  String? fromDateFilter;
  String? toDateFilter;
  String? siteIdFilter;
  String? siteNameFilter;
  String? siteSupervisorIdFilter;
  String? siteSupervisorNameFilter;
  String? source;
  int? assigneeUserType;
  bool filtersLocked = false;

  bool get isFilterApplied =>
      statusFilter != null ||
      (statusesFilter != null && statusesFilter!.isNotEmpty) ||
      fromDateFilter != null ||
      toDateFilter != null ||
      siteIdFilter != null ||
      siteSupervisorIdFilter != null;

  @override
  Future<List<PenaltyModel>> fetchListData(int page) {
    return _repository.getPenaltyList(
      page: page,
      limit: pageSize,
      status: _usesStatusesFilter ? null : statusFilter,
      statuses: _usesStatusesFilter ? statusesFilter : null,
      search: search,
      fromDate: fromDateFilter,
      toDate: toDateFilter,
      siteId: siteIdFilter,
      siteSupervisorId: siteSupervisorIdFilter,
      source: source,
      assigneeUserType: assigneeUserType,
    );
  }

  void applyAssigneeUserType(int? value) {
    if (assigneeUserType == value) return;
    assigneeUserType = value;
    add(const RefreshPaginationList());
  }

  FutureOr<void> _onSearch(SearchPenaltyList event, Emitter<PaginationListState<PenaltyModel>> emit) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchPenaltyList());
    });
  }

  Future<void> _performSearch(DebouncedSearchPenaltyList event, Emitter<PaginationListState<PenaltyModel>> emit) async {
    try {
      emit(const PaginationListState.loading(loading: true));
      final result = await fetchListData(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilter(ApplyPenaltyFilter event, Emitter<PaginationListState<PenaltyModel>> emit) {
    if (filtersLocked) return null;
    statusFilter = event.status;
    fromDateFilter = event.fromDate?.isEmpty ?? true ? null : event.fromDate;
    toDateFilter = event.toDate?.isEmpty ?? true ? null : event.toDate;
    siteIdFilter = event.siteId?.isEmpty ?? true ? null : event.siteId;
    siteNameFilter = siteIdFilter == null ? null : event.siteName;
    siteSupervisorIdFilter = event.siteSupervisorId?.isEmpty ?? true ? null : event.siteSupervisorId;
    siteSupervisorNameFilter = siteSupervisorIdFilter == null ? null : event.siteSupervisorName;
    add(const DebouncedSearchPenaltyList());
  }

  FutureOr<void> _onClearFilters(ClearPenaltyFilters event, Emitter<PaginationListState<PenaltyModel>> emit) {
    if (filtersLocked) return null;
    statusFilter = null;
    statusesFilter = null;
    fromDateFilter = null;
    toDateFilter = null;
    siteIdFilter = null;
    siteNameFilter = null;
    siteSupervisorIdFilter = null;
    siteSupervisorNameFilter = null;
    add(const DebouncedSearchPenaltyList());
  }

  void _onUpdateItem(UpdatePenaltyItem event, Emitter<PaginationListState<PenaltyModel>> emit) {
    final list = List<PenaltyModel>.from(state.data);
    final index = list.indexWhere((element) => element.id == event.item.id);
    if (index == -1) return;
    if (!_statusAllows(event.item.status)) {
      list.removeAt(index);
    } else {
      list[index] = event.item;
    }
    emit(state.copyWith(data: list));
  }

  bool get _usesStatusesFilter => statusesFilter != null && statusesFilter!.trim().isNotEmpty;

  bool _statusAllows(int? itemStatus) {
    if (_usesStatusesFilter) {
      final allowed = statusesFilter!.split(',').map((token) => token.trim().toUpperCase()).where((token) => token.isNotEmpty);
      if (itemStatus != null && allowed.contains(itemStatus.toString())) return true;
      final token = switch (itemStatus) {
        PenaltyStatusHelper.pending => 'PENDING',
        PenaltyStatusHelper.approved => 'APPROVED',
        PenaltyStatusHelper.rejected => 'REJECTED',
        PenaltyStatusHelper.revoked => 'REVOKED',
        _ => null,
      };
      return token != null && allowed.contains(token);
    }
    if (statusFilter != null) return statusFilter == itemStatus;
    return true;
  }

  Future<List<UploadFileResponse>> _uploadAttachments(List<dynamic> documents) async {
    if (documents.isEmpty) return [];

    final filesToUpload = <XFile>[];
    for (final doc in documents) {
      if (doc is XFile) {
        filesToUpload.add(doc);
      } else if (doc is PlatformFile && doc.path != null) {
        filesToUpload.add(XFile(doc.path!));
      } else if (doc is String && doc.isNotEmpty) {
        filesToUpload.add(XFile(doc));
      } else {
        final filePath = (doc as dynamic).path as String?;
        if (filePath != null && filePath.isNotEmpty) {
          filesToUpload.add(XFile(filePath));
        }
      }
    }

    if (filesToUpload.isEmpty) return [];

    final uploadResult = await _amazonRepository.uploadUserImagesToS3(images: filesToUpload, folderType: 'image');

    final uploadedFiles = <UploadFileResponse>[];
    for (final file in uploadResult) {
      final key = file.filename;
      if (key == null || key.isEmpty) continue;
      final size = file.xFile != null ? await file.xFile!.length() : 0;
      final mimeType = file.xFile != null ? (lookupMimeType(file.xFile!.path) ?? 'image/webp') : 'image/webp';
      uploadedFiles.add(
        UploadFileResponse(path: key, name: path.basename(file.xFile?.name ?? key), size: size, type: mimeType),
      );
    }
    return uploadedFiles;
  }

  Future<bool> createPenalty({
    required String guardId,
    required String comments,
    required num penaltyAmount,
    required String penaltyOptionId,
    double? latitude,
    double? longitude,
    String? date,
    String? siteId,
    int? assigneeUserType,
    List<dynamic>? attachments,
  }) async {
    try {
      await processRequest(
        () async {
          final uploadedAttachments = (attachments == null || attachments.isEmpty)
              ? <UploadFileResponse>[]
              : await _uploadAttachments(attachments);
          await _repository.createPenalty(
            request: CreatePenaltyRequest(
              guardId: guardId,
              comments: comments,
              penaltyAmount: penaltyAmount,
              penaltyOptionId: penaltyOptionId,
              latitude: latitude,
              longitude: longitude,
              date: date,
              siteId: siteId,
              assigneeUserType: assigneeUserType,
              attachments: uploadedAttachments.isEmpty ? null : uploadedAttachments,
            ),
          );
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> approvePenalty({required String id, required num companyPenaltyAmount}) async {
    try {
      await processRequest(
        () => _repository.reviewPenalty(
          id: id,
          request: ReviewPenaltyRequest(status: 2, companyPenaltyAmount: companyPenaltyAmount),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      _publishPenaltyUpdate(updated);
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> revokePenalty({required String id, required String revokeReason, String? attendanceAction}) async {
    try {
      await processRequest(
        () => _repository.revokePenalty(
          id: id,
          request: RevokePenaltyRequest(revokeReason: revokeReason, attendanceAction: attendanceAction),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      _publishPenaltyUpdate(updated);
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  void _publishPenaltyUpdate(PenaltyModel updated) {
    add(UpdatePenaltyItem(updated));
  }

  Future<bool> rejectPenalty({required String id, required String rejectReason}) async {
    try {
      await processRequest(
        () => _repository.reviewPenalty(
          id: id,
          request: ReviewPenaltyRequest(status: 3, rejectReason: rejectReason),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final updated = await _repository.getPenaltyDetail(id: id);
      _publishPenaltyUpdate(updated);
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<void> _exportPenaltyList(ExportPenaltyListEvent event, Emitter<PaginationListState<PenaltyModel>> emit) async {
    try {
      event.onStart();
      final Map<String, dynamic> queryParams = {
        'page': 1,
        'limit': 10,
        'exportType': event.exportType,
        'fromDate': fromDateFilter ?? '',
        'toDate': toDateFilter ?? '',
        if (search?.isNotEmpty == true) 'search': search,
        if (_usesStatusesFilter) 'status': statusesFilter,
        if (!_usesStatusesFilter && statusFilter != null) 'status': statusFilter,
        if (siteIdFilter != null && siteIdFilter!.isNotEmpty) 'siteId': siteIdFilter,
        if (siteSupervisorIdFilter != null && siteSupervisorIdFilter!.isNotEmpty)
          'siteSupervisorId': siteSupervisorIdFilter,
        if (source != null && source!.isNotEmpty) 'source': source,
        if (assigneeUserType != null) 'assigneeUserType': assigneeUserType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;

      final filePath = await exportService.downloadFile(
        endpoint: '/penalties/export',
        queryParameters: queryParams,
        fileNamePrefix: 'penalties-list',
        exportType: type,
      );
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      event.onStop();
    }
  }
}
