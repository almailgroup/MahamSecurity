import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/utils/constants.dart';


typedef GuardListState = PaginationListState<GuardData>;

base class GuardListBloc extends BaseBloc<GuardListEvent, GuardListState> {
  GuardListBloc({required UserRepository userRepository})
    : _userRepository = userRepository,
      super(const GuardListState()) {
    on<FetchGuardList>(_onFetchGuardList, transformer: droppable());
    on<RefreshGuardList>(_onRefreshGuardList, transformer: droppable());
    on<LoadMoreGuardList>(_onLoadMoreGuardList, transformer: droppable());
    add(const FetchGuardList());
  }

  final UserRepository _userRepository;

  /*Future<void> _onFetchGuardList(FetchGuardList event, Emitter<GuardListState> emit) async {
    final page = (state.data.length ~/ AppConstants.pageSize) + 1;

    */ /*final result = await processRequest(
      () => _userRepository.getGuardsList(page: page),
      loadingHandler: LoadingHandler.fromCallback(handleLoading: (value) => emit(state.copyWith(loading: value))),
      errorHandler: ErrorHandler.fromCallback(handleError: (error, [stackTrace]) => emit(state.copyWith(error: error))),
    );

    if (result != null) {
      emit(state.copyWith(data: [...state.data, ...result], reachAtEnd: result.length < AppConstants.pageSize));
    }*/ /*
  }*/
  Future<void> _onFetchGuardList(FetchGuardList event, Emitter<GuardListState> emit) async {
    if (state.reachAtEnd) return; // Already at end, do nothing

    const totalItems = 40;
    const pageSize = AppConstants.pageSize;
    final currentPage = (state.data.length ~/ pageSize) + 1;

    emit(state.copyWith(loading: true));

    await Future<void>.delayed(const Duration(milliseconds: 500)); // simulate API delay

    final now = DateTime.now();

    final fullList = List.generate(totalItems, (index) {
      return GuardData(
        name: 'Guard #$index',
        email: 'guard$index@example.com',
        mobile: '98765432${index.toString().padLeft(2, '0')}',
        password: 'Password@${index + 1}',
        gender: index % 2 == 0 ? 'male' : 'female',
        dateOfBirth: '1990-${(index % 12 + 1).toString().padLeft(2, '0')}-${(index % 28 + 1).toString().padLeft(2, '0')}',
        height: '${170 + index % 10}',
        weight: '${65 + index % 15}',
        language: 'en',
        guardType: 'guardTypeId$index',
        joinDate: '2024-10-${(index % 30 + 1).toString().padLeft(2, '0')}',
        street: 'Street #$index',
        city: 'City ${(index % 5) + 1}',
        state: 'State ${(index % 3) + 1}',
        country: 'Country ${(index % 2) + 1}',
        zipcode: '4000${index.toString().padLeft(2, '0')}',
        address: 'Street #$index, City ${(index % 5) + 1}, State ${(index % 3) + 1}, Country ${(index % 2) + 1}',
        countryId: 'countryId$index',
        stateId: 'stateId$index',
        cityId: 'cityId$index',
        coordinates: [0.0 + index, 0.0 + index],
        notes: 'Guard $index: Skilled in site patrol and access control.',
        guardDocument: [
          GuardDocument(
            name: 'doc_$index.png',
            size: 204800 + index,
            type: 'image/png',
            path: 'document/doc_$index.png',
            thumbnail: null,
          )
        ],
      );
    });

    final startIndex = (currentPage - 1) * pageSize;
    final endIndex = (startIndex + pageSize).clamp(0, totalItems);
    final nextPageItems = startIndex < endIndex ? fullList.sublist(startIndex, endIndex) : <void>[];

    final isLastPage = endIndex >= totalItems;

    emit(
      state.copyWith(
        data: [...state.data, ...nextPageItems as List<GuardData>],
        reachAtEnd: isLastPage,
        loading: false,
      ),
    );
  }

  /*Future<void> _onFetchGuardList(FetchGuardList event, Emitter<GuardListState> emit) async {
    // Simulate loading
    emit(state.copyWith(loading: true));

    // Add static dummy data
    await Future.delayed(const Duration(milliseconds: 500)); // delay
    final dummyGuards = List.generate(40, (index) {
      final now = DateTime.now();
      return GuardData(
        id: index.toString(),
        title: 'Guard #$index',
        message: 'Test notification message for item $index.',
        notificationType: index % 3,
        isRead: index.isEven,
        data: '{"sampleKey":"sampleValue"}',
        createdAt: now.subtract(Duration(days: index)),
        updatedAt: now.subtract(Duration(days: index)),
      );
    });

    emit(state.copyWith(
      data: [...state.data, ...dummyGuards],
      reachAtEnd: true, // mark as end of pagination for now
      loading: false,
    ));
  }*/

  Future<void> _onRefreshGuardList(RefreshGuardList event, Emitter<GuardListState> emit) async {
    emit(const GuardListState());
    add(const FetchGuardList());
  }

  Future<void> _onLoadMoreGuardList(LoadMoreGuardList event, Emitter<GuardListState> emit) async {
    if (state.reachAtEnd) return;
    add(const FetchGuardList());
  }
}
