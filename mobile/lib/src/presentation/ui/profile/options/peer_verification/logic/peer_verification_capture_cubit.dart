import 'package:equatable/equatable.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

enum PeerCaptureResult { success, missingInput, locationRequired, photoFailed, failed }

class _CaptureStop implements Exception {
  const _CaptureStop(this.result);

  final PeerCaptureResult result;
}

class PeerVerificationCaptureState extends Equatable {
  const PeerVerificationCaptureState({this.photoPath});

  final String? photoPath;

  PeerVerificationCaptureState copyWith({String? photoPath, bool clearPhoto = false}) {
    return PeerVerificationCaptureState(photoPath: clearPhoto ? null : photoPath ?? this.photoPath);
  }

  @override
  List<Object?> get props => [photoPath];
}

base class PeerVerificationCaptureCubit extends BaseCubit<PeerVerificationCaptureState> {
  PeerVerificationCaptureCubit({
    required PeerVerificationRepository repository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
    required this.peerVerificationId,
  }) : _repository = repository,
       _amazonRepository = amazonRepository,
       _loadingHandler = loadingHandler,
       super(const PeerVerificationCaptureState());

  final PeerVerificationRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;
  final String peerVerificationId;

  Future<bool> takePhoto() async {
    final file = await ImagePicker().pickImage(source: ImageSource.camera, imageQuality: 85);
    if (file == null) return false;
    emit(state.copyWith(photoPath: file.path));
    return true;
  }

  Future<Position?> currentPosition() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
      return null;
    }
    if (!await Geolocator.isLocationServiceEnabled()) return null;
    try {
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
    } catch (_) {
      return null;
    }
  }

  Future<PeerCaptureResult> submit({String? note}) async {
    final photoPath = state.photoPath;
    final trimmedNote = note?.trim() ?? '';
    if ((photoPath == null || photoPath.isEmpty) && trimmedNote.isEmpty) {
      return PeerCaptureResult.missingInput;
    }

    try {
      await processRequest(
        () async {
          final position = await currentPosition();
          if (position == null) throw const _CaptureStop(PeerCaptureResult.locationRequired);
          String? photoKey;
          if (photoPath != null && photoPath.isNotEmpty) {
            final uploaded = await _amazonRepository.uploadUserImagesToS3(
              images: [XFile(photoPath)],
              folderType: 'peer-verification/$peerVerificationId',
            );
            photoKey = uploaded.isEmpty ? null : uploaded.first.filename;
            if (photoKey == null || photoKey.isEmpty) {
              throw const _CaptureStop(PeerCaptureResult.photoFailed);
            }
          }
          await _repository.submit(
            id: peerVerificationId,
            photo: photoKey,
            note: trimmedNote.isEmpty ? null : trimmedNote,
            latitude: position.latitude,
            longitude: position.longitude,
          );
        },
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      return PeerCaptureResult.success;
    } on _CaptureStop catch (error) {
      return error.result;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return PeerCaptureResult.failed;
    }
  }
}
