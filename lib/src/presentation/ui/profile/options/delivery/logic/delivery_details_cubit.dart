import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/repository/delivery_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

class DeliveryDetailsState {
  const DeliveryDetailsState({this.delivery, this.loading = false, this.error});

  final DeliveryRecord? delivery;
  final bool loading;
  final Object? error;

  DeliveryDetailsState copyWith({DeliveryRecord? delivery, bool? loading, Object? error, bool clearError = false}) {
    return DeliveryDetailsState(
      delivery: delivery ?? this.delivery,
      loading: loading ?? this.loading,
      error: clearError ? null : error ?? this.error,
    );
  }
}

base class DeliveryDetailsCubit extends BaseCubit<DeliveryDetailsState> {
  DeliveryDetailsCubit({
    required DeliveryRepository repository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
    DeliveryRecord? initialDelivery,
    String? deliveryId,
  }) : _repository = repository,
       _amazonRepository = amazonRepository,
       _loadingHandler = loadingHandler,
       super(DeliveryDetailsState(delivery: initialDelivery, loading: true)) {
    final id = initialDelivery?.id ?? deliveryId ?? '';
    if (id.isNotEmpty) {
      fetch(id);
    } else {
      emit(state.copyWith(loading: false));
    }
  }

  final DeliveryRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;

  Future<void> fetch(String id) async {
    emit(state.copyWith(loading: true, clearError: true));
    Object? requestError;
    final result = await processRequest(
      () => _repository.getDeliveryDetails(deliveryId: id),
      errorHandler: (error, _) => requestError = error,
    );
    if (isClosed) return;
    if (result == null) {
      emit(state.copyWith(loading: false, error: requestError));
      return;
    }
    emit(state.copyWith(loading: false, delivery: result, clearError: true));
  }

  Future<bool> accept({String? comment}) {
    return _update((id) => _repository.acceptDelivery(deliveryId: id, comment: comment));
  }

  Future<bool> markReceived({required String comment, required List<XFile> files}) {
    return _update((id) async {
      final documents = await uploadDeliveryFiles(amazonRepository: _amazonRepository, files: files);
      return _repository.markDeliveryReceived(deliveryId: id, comment: comment, documents: documents);
    });
  }

  Future<bool> approve({required String comment}) {
    return _update((id) => _repository.approveDelivery(deliveryId: id, comment: comment));
  }

  Future<bool> closeDelivery({String comment = ''}) {
    return _update((id) => _repository.closeDelivery(deliveryId: id, comment: comment));
  }

  Future<bool> assignDelivery({required String toGuardId, String comment = ''}) {
    return _update(
      (id) => _repository.assignDelivery(deliveryId: id, toGuardId: toGuardId, comment: comment),
    );
  }

  Future<bool> _update(Future<DeliveryRecord> Function(String id) request) async {
    final id = state.delivery?.id ?? '';
    if (id.isEmpty) return false;
    final result = await processRequest(() => request(id), loadingHandler: _loadingHandler.handleLoading);
    if (result == null || isClosed) return false;
    emit(state.copyWith(delivery: result, clearError: true));
    return true;
  }
}
