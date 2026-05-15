import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ComplaintListBloc extends PaginationListBloc<ComplaintResponseData> {
  ComplaintListBloc(
    super.initialState, {
    required this.taskRepository,
    required this.loadingHandler,
    required this.companyRepository,
    required this.userRepository,
  }) {
    on<DeleteComplaintList>(onDeleteComplain);
    on<SearchComplainList>(_onSearchComplainList);
    on<DebouncedSearchComplainList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<ClearComplaintFilters>(_onClearComplaintFilters);
    on<ChangeComplaintType>(_onChangeComplaintType);
  }

  final TaskRepository taskRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;
  final UserRepository userRepository;

  Timer? _debounce;
  String? search;
  TasksStatus? selectStatus = TasksStatus.all;
  List<SiteData>? siteList;
  SiteData? selectSite;
  int? complainType;

  @override
  Future<List<ComplaintResponseData>> fetchListData(int page) => _getList(page);

  Future<List<ComplaintResponseData>> _getList(int page) async {
    final userData = userRepository.getCurrentUser();
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requestComplainType = switch (userType) {
      UserType.guard => null,
      UserType.company => complainType ?? ComplainType.site.type,
      _ => ComplainType.guard.type,
    };
    final requestSiteId = requestComplainType == ComplainType.guard.type ? null : selectSite?.id;

    return taskRepository.getComplaintList(
      page: page,
      search: search,
      status: selectStatus?.value,
      siteId: requestSiteId,
      complainType: requestComplainType,
    );
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<ComplaintResponseData>> emit) async {
    final userData = userRepository.getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    if (userType == UserType.guard) {
      siteList = null;
      selectSite = null;
      return;
    }
    try {
      final result = await processRequest(companyRepository.getSiteList);
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  bool get isFilterApplied {
    return search?.isNotEmpty == true ||
        (selectStatus != null && selectStatus != TasksStatus.all) ||
        selectSite != null;
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ComplaintResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> onDeleteComplain(
    DeleteComplaintList event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(
        () => taskRepository.deleteComplain(complainId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _onSearchComplainList(SearchComplainList event, Emitter<PaginationListState<ComplaintResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchComplainList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchComplainList event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(
    OnApplyFilterEvent event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          TasksStatus.values.firstWhereOrNull(
            (element) =>
                element.name ==
                TasksStatus.values
                    .firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus)
                    ?.name,
          ) ??
          TasksStatus.all;
    }
    if (!event.selectSite.isNullOrEmpty) {
      selectSite = siteList?.firstWhereOrNull((element) => element.name == event.selectSite);
    }

    add(const DebouncedSearchComplainList());
  }

  FutureOr<void> _onClearComplaintFilters(
    ClearComplaintFilters event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    search = null;
    selectStatus = TasksStatus.all;
    selectSite = null;

    add(const DebouncedSearchComplainList());
  }

  FutureOr<void> _onChangeComplaintType(
    ChangeComplaintType event,
    Emitter<PaginationListState<ComplaintResponseData>> emit,
  ) {
    if (complainType != event.complainType) {
      complainType = event.complainType;
      if (complainType == ComplainType.guard.type) {
        selectSite = null;
      }
      add(const DebouncedSearchComplainList());
    }
  }
}
