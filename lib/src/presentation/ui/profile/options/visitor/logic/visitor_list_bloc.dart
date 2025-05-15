import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/utils/constants.dart';

import 'visitor_list_event.dart';

typedef VisitorListState = PaginationListState<VisitorData>;

base class VisitorListBloc extends BaseBloc<VisitorListEvent, VisitorListState> {
  VisitorListBloc({required UserRepository userRepository})
    : _userRepository = userRepository,
      super(const VisitorListState()) {
    on<FetchVisitorList>(_onFetchVisitorList, transformer: droppable());
    on<RefreshVisitorList>(_onRefreshVisitorList, transformer: droppable());
    on<LoadMoreVisitorList>(_onLoadMoreVisitorList, transformer: droppable());
    add(const FetchVisitorList());
  }

  final UserRepository _userRepository;

  /*Future<void> _onFetchVisitorList(FetchVisitorList event, Emitter<VisitorListState> emit) async {
    final page = (state.data.length ~/ AppConstants.pageSize) + 1;

    */ /*final result = await processRequest(
      () => _userRepository.getVisitorsList(page: page),
      loadingHandler: LoadingHandler.fromCallback(handleLoading: (value) => emit(state.copyWith(loading: value))),
      errorHandler: ErrorHandler.fromCallback(handleError: (error, [stackTrace]) => emit(state.copyWith(error: error))),
    );

    if (result != null) {
      emit(state.copyWith(data: [...state.data, ...result], reachAtEnd: result.length < AppConstants.pageSize));
    }*/ /*
  }*/
  Future<void> _onFetchVisitorList(FetchVisitorList event, Emitter<VisitorListState> emit) async {
    if (state.reachAtEnd) return; // Already at end, do nothing

    const totalItems = 40;
    const pageSize = AppConstants.pageSize;
    final currentPage = (state.data.length ~/ pageSize) + 1;

    emit(state.copyWith(loading: true));

    await Future<void>.delayed(const Duration(milliseconds: 500)); // simulate API delay

    final now = DateTime.now();

    final fullList = List.generate(totalItems, (index) {
      return VisitorData(
        id: index.toString(),
        fullName: 'Visitor #$index',
        mobileNumber: '98765432${index.toString().padLeft(2, '0')}',
        purposeOfVisit: 'Purpose ${index % 5 + 1}',
        dateTime: now.subtract(Duration(hours: index * 2)),
        vehicleType:
            index % 3 == 0
                ? 'Car'
                : index % 3 == 1
                ? 'Bike'
                : 'None',
        vehicleNumber: index % 3 == 2 ? '' : 'MH12AB${(1000 + index)}',
        createdAt: now.subtract(Duration(days: index)),
        updatedAt: now.subtract(Duration(days: index)),
      );
    });

    final startIndex = (currentPage - 1) * pageSize;
    final endIndex = (startIndex + pageSize).clamp(0, totalItems);
    final nextPageItems = startIndex < endIndex ? fullList.sublist(startIndex, endIndex) : <void>[];

    final isLastPage = endIndex >= totalItems;

    emit(
      state.copyWith(
        data: [...state.data, ...nextPageItems as List<VisitorData>],
        reachAtEnd: isLastPage,
        loading: false,
      ),
    );
  }

  /*Future<void> _onFetchVisitorList(FetchVisitorList event, Emitter<VisitorListState> emit) async {
    // Simulate loading
    emit(state.copyWith(loading: true));

    // Add static dummy data
    await Future.delayed(const Duration(milliseconds: 500)); // delay
    final dummyVisitors = List.generate(40, (index) {
      final now = DateTime.now();
      return VisitorData(
        id: index.toString(),
        title: 'Visitor #$index',
        message: 'Test notification message for item $index.',
        notificationType: index % 3,
        isRead: index.isEven,
        data: '{"sampleKey":"sampleValue"}',
        createdAt: now.subtract(Duration(days: index)),
        updatedAt: now.subtract(Duration(days: index)),
      );
    });

    emit(state.copyWith(
      data: [...state.data, ...dummyVisitors],
      reachAtEnd: true, // mark as end of pagination for now
      loading: false,
    ));
  }*/

  Future<void> _onRefreshVisitorList(RefreshVisitorList event, Emitter<VisitorListState> emit) async {
    emit(const VisitorListState());
    add(const FetchVisitorList());
  }

  Future<void> _onLoadMoreVisitorList(LoadMoreVisitorList event, Emitter<VisitorListState> emit) async {
    if (state.reachAtEnd) return;
    add(const FetchVisitorList());
  }
}
