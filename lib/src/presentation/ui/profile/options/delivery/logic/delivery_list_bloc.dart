import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/repository/delivery_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

class SearchDeliveryList extends PaginationListEvent {
  const SearchDeliveryList(this.query);

  final String query;
}

class DebouncedSearchDeliveryList extends PaginationListEvent {
  const DebouncedSearchDeliveryList();
}

class RefreshDeliveryListQuietly extends PaginationListEvent {
  const RefreshDeliveryListQuietly();
}

class ApplyDeliveryFilters extends PaginationListEvent {
  const ApplyDeliveryFilters({
    this.status,
    this.deliveryTypeId,
    this.siteManagementId,
    this.fromDate,
    this.toDate,
  });

  final int? status;
  final String? deliveryTypeId;
  final String? siteManagementId;
  final String? fromDate;
  final String? toDate;
}

base class DeliveryListBloc extends PaginationListBloc<DeliveryRecord> {
  DeliveryListBloc(
    super.initialState, {
    required DeliveryRepository repository,
    required AmazonRepository amazonRepository,
    required this.loadingHandler,
  }) : _repository = repository,
       _amazonRepository = amazonRepository {
    on<SearchDeliveryList>(_onSearch);
    on<DebouncedSearchDeliveryList>(_performSearch);
    on<ApplyDeliveryFilters>(_onFilters);
    on<RefreshDeliveryListQuietly>(_onQuietRefresh);
  }

  final DeliveryRepository _repository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  int? statusFilter;
  String? deliveryTypeId;
  String? siteManagementId;
  String? fromDate;
  String? toDate;

  bool get isFilterApplied =>
      statusFilter != null ||
      (deliveryTypeId?.isNotEmpty ?? false) ||
      (siteManagementId?.isNotEmpty ?? false) ||
      (fromDate?.isNotEmpty ?? false) ||
      (toDate?.isNotEmpty ?? false);

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  Future<List<DeliveryRecord>> fetchListData(int page) {
    return _repository.getDeliveries(
      page: page,
      limit: pageSize,
      search: search,
      status: statusFilter,
      deliveryType: deliveryTypeId,
      siteManagementId: siteManagementId,
      fromDate: fromDate,
      toDate: toDate,
    );
  }

  void _onSearch(SearchDeliveryList event, Emitter<PaginationListState<DeliveryRecord>> emit) {
    final query = event.query.trim();
    search = query.isEmpty ? null : query;
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () => add(const DebouncedSearchDeliveryList()));
  }

  Future<void> _performSearch(
    DebouncedSearchDeliveryList event,
    Emitter<PaginationListState<DeliveryRecord>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, data: [], error: null));
      final result = await fetchListData(1);
      emit(
        PaginationListState<DeliveryRecord>(
          data: result,
          reachAtEnd: result.length < pageSize,
          loading: false,
        ),
      );
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(loading: false, error: error));
    }
  }

  Future<void> _onQuietRefresh(
    RefreshDeliveryListQuietly event,
    Emitter<PaginationListState<DeliveryRecord>> emit,
  ) async {
    final result = await processRequest(() => fetchListData(1));
    if (result == null || isClosed) return;
    emit(
      state.copyWith(
        data: result,
        reachAtEnd: result.length < pageSize,
        loading: false,
      ),
    );
  }

  void _onFilters(ApplyDeliveryFilters event, Emitter<PaginationListState<DeliveryRecord>> emit) {
    statusFilter = event.status;
    deliveryTypeId = event.deliveryTypeId;
    siteManagementId = event.siteManagementId;
    fromDate = event.fromDate;
    toDate = event.toDate;
    add(const DebouncedSearchDeliveryList());
  }

  Future<bool> createDelivery({
    required String deliveryTypeId,
    required String comment,
    DateTime? expectedAt,
    List<XFile> files = const [],
  }) async {
    final result = await processRequest(() async {
      final documents = await uploadDeliveryFiles(amazonRepository: _amazonRepository, files: files);
      return _repository.createDelivery(
        deliveryType: deliveryTypeId,
        comment: comment,
        expectedAt: expectedAt,
        documents: documents,
      );
    }, loadingHandler: loadingHandler.handleLoading);
    if (result == null) return false;
    add(const RefreshPaginationList());
    return true;
  }
}
