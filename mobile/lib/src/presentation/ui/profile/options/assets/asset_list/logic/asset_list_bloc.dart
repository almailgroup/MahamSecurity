import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/services/network/request/asset_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_event.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';

base class AssetListBloc extends PaginationListBloc<AssetModel> {
  AssetListBloc(
    super.initialState, {
    required AssetRepository repository,
    required AmazonRepository amazonRepository,
    required this.loadingHandler,
    this.assignedToGuardId,
  }) : _repository = repository,
       _amazonRepository = amazonRepository {
    on<SearchAssetList>(_onSearch);
    on<DebouncedSearchAssetList>(_performSearch);
    on<ApplyAssetFilter>(_onApplyFilter);
    on<ClearAssetFilters>(_onClearFilters);
    on<ToggleAssetActiveStatus>(_onToggleStatus);
  }

  final AssetRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler loadingHandler;
  final String? assignedToGuardId;
  Timer? _debounce;
  String? search;
  int? statusFilter;
  String? categoryFilter;
  int? conditionFilter;
  String? siteFilter;

  bool get isFilterApplied =>
      statusFilter != null ||
      (categoryFilter != null && categoryFilter!.isNotEmpty) ||
      conditionFilter != null ||
      (siteFilter != null && siteFilter!.isNotEmpty);

  @override
  Future<List<AssetModel>> fetchListData(int page) {
    final guardId = assignedToGuardId?.trim() ?? '';
    if (guardId.isNotEmpty) {
      return _repository.getGuardAssignedAssets(page: page, limit: pageSize, search: search);
    }
    return _repository.getAssetList(
      page: page,
      limit: pageSize,
      search: search,
      status: statusFilter,
      category: categoryFilter,
      condition: conditionFilter,
      siteId: siteFilter,
    );
  }

  void _onSearch(SearchAssetList event, Emitter<PaginationListState<AssetModel>> emit) {
    final searchQuery = event.query.trim();
    search = searchQuery.isEmpty ? null : searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchAssetList());
    });
  }

  Future<void> _performSearch(DebouncedSearchAssetList event, Emitter<PaginationListState<AssetModel>> emit) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(PaginationListState<AssetModel>(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  void _onApplyFilter(ApplyAssetFilter event, Emitter<PaginationListState<AssetModel>> emit) {
    statusFilter = event.status;
    categoryFilter = event.categoryId?.isEmpty ?? true ? null : event.categoryId;
    conditionFilter = event.condition;
    siteFilter = event.siteId?.isEmpty ?? true ? null : event.siteId;
    add(const DebouncedSearchAssetList());
  }

  void _onClearFilters(ClearAssetFilters event, Emitter<PaginationListState<AssetModel>> emit) {
    statusFilter = null;
    categoryFilter = null;
    conditionFilter = null;
    siteFilter = null;
    add(const DebouncedSearchAssetList());
  }

  Future<void> _onToggleStatus(ToggleAssetActiveStatus event, Emitter<PaginationListState<AssetModel>> emit) async {
    try {
      final list = List<AssetModel>.from(state.data);
      final item = list[event.index];
      final nextStatus = item.isActiveStatus ? 2 : 1;
      await processRequest(
        () => _repository.updateAssetStatus(id: event.id, isActive: nextStatus),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      list[event.index] = item.copyWith(isActive: nextStatus);
      emit(state.copyWith(data: list));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<List<AssetPhotoModel>> _uploadPhotos(List<dynamic> documents) async {
    if (documents.isEmpty) return [];

    final existing = <AssetPhotoModel>[];
    final filesToUpload = <XFile>[];
    for (final doc in documents) {
      if (doc is AssetPhotoModel) {
        existing.add(doc);
      } else if (doc is XFile) {
        filesToUpload.add(doc);
      } else if (doc is PlatformFile && doc.path != null) {
        filesToUpload.add(XFile(doc.path!));
      } else if (doc is String && doc.isNotEmpty) {
        filesToUpload.add(XFile(doc));
      }
    }

    if (filesToUpload.isEmpty) return existing;

    final uploadResult = await _amazonRepository.uploadUserImagesToS3(images: filesToUpload, folderType: 'asset');

    final uploadedFiles = <AssetPhotoModel>[];
    for (final file in uploadResult) {
      final key = file.filename;
      if (key == null || key.isEmpty) continue;
      final size = file.xFile != null ? await file.xFile!.length() : 0;
      final mimeType = file.xFile != null ? (lookupMimeType(file.xFile!.path) ?? 'image/webp') : 'image/webp';
      uploadedFiles.add(
        AssetPhotoModel(
          name: path.basename(file.xFile?.name ?? key),
          fileUrl: key,
          fileType: mimeType,
          fileSize: size,
          thumbnail: file.thumbnail,
        ),
      );
    }
    return [...existing, ...uploadedFiles];
  }

  Future<bool> saveAsset({
    required String name,
    required String serialNumber,
    required String category,
    required int condition,
    String? description,
    List<dynamic>? photos,
    String? id,
  }) async {
    try {
      await processRequest(
        () async {
          final uploadedPhotos = (photos == null || photos.isEmpty) ? <AssetPhotoModel>[] : await _uploadPhotos(photos);
          final request = CreateAssetRequest(
            name: name,
            serialNumber: serialNumber,
            category: category,
            condition: condition,
            description: description,
            photos: uploadedPhotos,
          );
          if (id != null && id.isNotEmpty) {
            await _repository.updateAsset(id: id, request: request);
          } else {
            await _repository.createAsset(request: request);
          }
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

  Future<bool> assignAssets({
    required List<String> assetIds,
    required AssetAssignmentLevel level,
    String? toSiteId,
    String? toUserId,
    String? notes,
    bool reassign = false,
  }) async {
    try {
      await processRequest(
        () => _repository.assignAssets(
          request: AssignAssetsRequest(
            assetIds: assetIds,
            level: level.value,
            toSiteId: toSiteId,
            toUserId: toUserId,
            notes: notes,
            reassign: reassign,
          ),
        ),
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

  Future<bool> returnAsset({required AssetModel asset, String? notes, String? returnTo}) async {
    final isGuardReturn = assignedToGuardId != null && assignedToGuardId!.isNotEmpty;
    try {
      await processRequest(
        () => _repository.returnAssetById(
          id: asset.id,
          request: ReturnAssetByIdRequest(returnTo: isGuardReturn ? (returnTo ?? 'company') : null, notes: notes),
        ),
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

  Future<bool> reassignAsset({required AssetModel asset, required String toUserId, String? notes}) async {
    final fromGuardId = asset.currentGuardId ?? '';
    if (fromGuardId.isEmpty || toUserId.isEmpty) return false;
    try {
      await processRequest(
        () => _repository.reassignAsset(
          id: asset.id,
          request: ReassignAssetRequest(fromGuardId: fromGuardId, toGuardId: toUserId, notes: notes),
        ),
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

  Future<bool> deleteAsset({required String id}) async {
    try {
      await processRequest(
        () => _repository.deleteAsset(id: id),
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

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
