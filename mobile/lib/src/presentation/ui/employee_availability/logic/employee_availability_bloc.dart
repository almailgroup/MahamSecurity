import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/response/employee_availability_response.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'employee_availability_event.dart';
import 'employee_availability_state.dart';

class EmployeeAvailabilityBloc extends Bloc<EmployeeAvailabilityEvent, EmployeeAvailabilityState> with HydratedMixin {
  EmployeeAvailabilityBloc({required CompanyRepository companyRepository})
    : _companyRepository = companyRepository,
      super(const EmployeeAvailabilityState()) {
    hydrate();
    on<FetchEmployeeAvailability>(_onFetchEmployeeAvailability);
    on<SearchEmployeeAvailability>(_onSearchEmployeeAvailability);
    on<FilterEmployeeAvailability>(_onFilterEmployeeAvailability);
    on<ChangePageLimit>(_onChangePageLimit);
    on<ChangeEmployeeAvailabilityWorkforce>(_onChangeWorkforce);
  }

  final CompanyRepository _companyRepository;
  Timer? _debounce;
  int _requestId = 0;

  Future<void> _onFetchEmployeeAvailability(
    FetchEmployeeAvailability event,
    Emitter<EmployeeAvailabilityState> emit,
  ) async {
    if (event.isLoadMore && (state.reachAtEnd || state.status is ProgressStatusProcessing)) return;
    final requestId = ++_requestId;

    try {
      int nextPage = 1;
      if (!event.isLoadMore) {
        emit(state.copyWith(status: const ProgressStatusProcessing(), page: 1));
      } else {
        nextPage = (state.data.length / state.limit).ceil() + 1;
        emit(state.copyWith(status: const ProgressStatusProcessing(), page: nextPage));
      }

      String? apiDaysLeft;
      if (state.daysLeft != 'All') {
        if (state.daysLeft == 'Free Guard') {
          apiDaysLeft = 'free';
        } else {
          apiDaysLeft = state.daysLeft.split(' ').first; // e.g., '1', '2', '7'
        }
      }

      final response = await _companyRepository.getEmployeeAvailability(
        page: state.page,
        limit: state.limit,
        search: state.search.isEmpty ? null : state.search,
        daysLeft: apiDaysLeft,
        exactMatch: true,
        assigneeUserType: state.assigneeUserType,
      );
      if (requestId != _requestId) return;

      final List<EmployeeAvailabilityResponse> newData = event.isLoadMore ? [...state.data, ...response] : response;
      final bool reachAtEnd = response.length < state.limit;

      emit(
        state.copyWith(
          status: ProgressStatusSuccess<List<EmployeeAvailabilityResponse>>(newData),
          data: newData,
          reachAtEnd: reachAtEnd,
        ),
      );
    } catch (e) {
      if (requestId != _requestId) return;
      if (!event.isLoadMore) {
        emit(state.copyWith(status: ProgressStatusFailed<Object>(e)));
      } else {
        emit(
          state.copyWith(
            page: state.page - 1,
            status: ProgressStatusSuccess<List<EmployeeAvailabilityResponse>>(state.data),
          ),
        ); // Revert page and status on fail
      }
    }
  }

  void _onSearchEmployeeAvailability(SearchEmployeeAvailability event, Emitter<EmployeeAvailabilityState> emit) {
    emit(state.copyWith(search: event.query));
    if (_debounce?.isActive ?? false) _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const FetchEmployeeAvailability());
    });
  }

  void _onFilterEmployeeAvailability(FilterEmployeeAvailability event, Emitter<EmployeeAvailabilityState> emit) {
    emit(state.copyWith(daysLeft: event.daysLeft));
    add(const FetchEmployeeAvailability());
  }

  void _onChangePageLimit(ChangePageLimit event, Emitter<EmployeeAvailabilityState> emit) {
    emit(state.copyWith(limit: event.limit));
    add(const FetchEmployeeAvailability());
  }

  void _onChangeWorkforce(ChangeEmployeeAvailabilityWorkforce event, Emitter<EmployeeAvailabilityState> emit) {
    if (state.assigneeUserType == event.assigneeUserType && state.data.isNotEmpty) return;
    _debounce?.cancel();
    emit(
      state.copyWith(
        assigneeUserType: event.assigneeUserType,
        search: '',
        daysLeft: 'All',
        data: const [],
        page: 1,
        reachAtEnd: false,
        status: const ProgressStatusProcessing(),
      ),
    );
    add(const FetchEmployeeAvailability());
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  EmployeeAvailabilityState? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List)
            .map((e) => EmployeeAvailabilityResponse.fromJson(e as Map<String, dynamic>))
            .toList();
        return state.copyWith(
          data: data,
          page: json['page'] as int? ?? 1,
          assigneeUserType: json['assigneeUserType'] as int? ?? UserType.guard.value,
          reachAtEnd: json['reachAtEnd'] as bool? ?? false,
        );
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(EmployeeAvailabilityState state) {
    if (state.search.isNotEmpty || (state.daysLeft.isNotEmpty && state.daysLeft != 'All')) {
      clear();
      return null;
    }
    return {
      'data': state.data.map((e) => e.toJson()).toList(),
      'page': state.page,
      'assigneeUserType': state.assigneeUserType,
      'reachAtEnd': state.reachAtEnd,
    };
  }
}
