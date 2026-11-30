import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/services/network/request/asset_request.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_details_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';

base class AssetDetailsCubit extends BaseCubit<AssetDetailsState> {
  AssetDetailsCubit({
    required AssetRepository repository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
    required AssetModel initialAsset,
  }) : _repository = repository,
       _amazonRepository = amazonRepository,
       _loadingHandler = loadingHandler,
       super(AssetDetailsState(asset: initialAsset, loading: true)) {
    fetchDetails();
  }

  final AssetRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;

  Future<void> fetchDetails() async {
    final id = state.asset.id;
    if (id.isEmpty) {
      emit(state.copyWith(loading: false, loaded: false));
      return;
    }

    emit(state.copyWith(loading: true, error: null));
    Object? requestError;
    final result = await processRequest(
      () => _repository.getAssetById(id: id),
      errorHandler: (error, _) => requestError = error,
    );
    if (isClosed) return;
    if (result != null) {
      emit(state.copyWith(loading: false, loaded: true, asset: result, error: null));
    } else {
      emit(state.copyWith(loading: false, loaded: false, error: requestError));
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
          final assetId = id ?? state.asset.id;
          await _repository.updateAsset(id: assetId, request: request);
        },
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      await fetchDetails();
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
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      await fetchDetails();
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> returnAsset({String? notes}) async {
    final asset = state.asset;
    if (asset.id.isEmpty) return false;
    try {
      await processRequest(
        () => _repository.returnAssetById(
          id: asset.id,
          request: ReturnAssetByIdRequest(notes: notes),
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      await fetchDetails();
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> reassignAsset({required String toUserId, String? notes}) async {
    final asset = state.asset;
    final fromGuardId = asset.currentGuardId ?? '';
    if (fromGuardId.isEmpty || toUserId.isEmpty) return false;
    try {
      await processRequest(
        () => _repository.reassignAsset(
          id: asset.id,
          request: ReassignAssetRequest(fromGuardId: fromGuardId, toGuardId: toUserId, notes: notes),
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      await fetchDetails();
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> toggleActiveStatus() async {
    try {
      final nextStatus = state.asset.isActiveStatus ? 2 : 1;
      await processRequest(
        () => _repository.updateAssetStatus(id: state.asset.id, isActive: nextStatus),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      await fetchDetails();
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  Future<bool> deleteAsset() async {
    try {
      await processRequest(
        () => _repository.deleteAsset(id: state.asset.id),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      return true;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }
}
