import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/announcement_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/logic/announcement_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/logic/announcement_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class AnnouncementListBloc extends PaginationListBloc<NewsData> {
  AnnouncementListBloc(
    super.initialState, {
    required this.announcementRepository,
    required this.loadingHandler,
    NewsListType initialType = NewsListType.assigned,
  }) : type = initialType {
    on<ChangeAnnouncementListType>(_onChangeType);
    on<SearchAnnouncementList>(_onSearch);
    on<DebouncedSearchAnnouncementList>(_performSearch);
    on<FilterAnnouncementEvent>(_onFilterAnnouncement);
    on<ClearAnnouncementFilters>(_onClearFilters);
    on<ChangeAnnouncementStatusFilter>(_onChangeStatusFilter);
    on<ChangeAnnouncementStatus>(_onChangeStatus);
    on<DeleteAnnouncementList>(_onDelete);
  }

  final AnnouncementRepository announcementRepository;
  final LoadingHandler loadingHandler;
  NewsListType type;

  Timer? _debounce;
  String? search;
  int? targetTypeFilter;
  int? statusFilter;

  bool get isFilterApplied => targetTypeFilter != null || statusFilter != null;

  @override
  Future<List<NewsData>> fetchListData(int page) async {
    final result = await announcementRepository.getAnnouncementList(
      page: page,
      type: type.value,
      status: statusFilter,
      targetType: targetTypeFilter,
      search: search,
    );
    return _applyClientFilters(result);
  }

  List<NewsData> _applyClientFilters(List<NewsData> list) {
    var result = list;
    if (targetTypeFilter != null) {
      result = result.where((e) {
        if (targetTypeFilter == 5) {
          return e.targetType == 5 || e.targetType == 7;
        }
        if (targetTypeFilter == 3) {
          return e.targetType == 3 || e.targetType == 1;
        }
        if (targetTypeFilter == 6) {
          return e.targetType == 6;
        }
        if (targetTypeFilter == 8) {
          return e.targetType == 8 || e.targetType == 2;
        }
        return e.targetType == targetTypeFilter;
      }).toList();
    }
    if (statusFilter != null) {
      result = result.where((e) => e.status == statusFilter).toList();
    }
    return result;
  }

  void _onChangeType(ChangeAnnouncementListType event, Emitter<PaginationListState<NewsData>> emit) {
    if (type == event.type) return;
    type = event.type;
    add(const RefreshPaginationList());
  }

  void _onFilterAnnouncement(FilterAnnouncementEvent event, Emitter<PaginationListState<NewsData>> emit) {
    targetTypeFilter = event.targetType;
    statusFilter = event.status;
    emit(AnnouncementListState(
      loading: true,
      targetTypeFilter: targetTypeFilter,
      statusFilter: statusFilter,
    ));
    add(const FetchPaginationList());
  }

  void _onClearFilters(ClearAnnouncementFilters event, Emitter<PaginationListState<NewsData>> emit) {
    targetTypeFilter = null;
    statusFilter = null;
    emit(const AnnouncementListState(loading: true));
    add(const FetchPaginationList());
  }

  void _onChangeStatusFilter(ChangeAnnouncementStatusFilter event, Emitter<PaginationListState<NewsData>> emit) {
    if (event.selectStatus.isNullOrEmpty) return;
    final activeStatus = ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus);
    statusFilter = activeStatus == ActiveStatus.all ? null : activeStatus?.value;
    add(const RefreshPaginationList());
  }

  void _onSearch(SearchAnnouncementList event, Emitter<PaginationListState<NewsData>> emit) {
    search = event.query.trim().toLowerCase();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      add(const DebouncedSearchAnnouncementList());
    });
  }

  void _performSearch(DebouncedSearchAnnouncementList event, Emitter<PaginationListState<NewsData>> emit) {
    emit(state.copyWith(loading: true, error: null));
    add(const FetchPaginationList());
  }

  Future<void> _onChangeStatus(ChangeAnnouncementStatus event, Emitter<PaginationListState<NewsData>> emit) async {
    try {
      await processRequest(
        () => announcementRepository.changeAnnouncementStatus(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<NewsData>.from(state.data);
      final current = list[event.index];
      list[event.index] = current.copyWith(
        status: current.status == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
      );
      emit(state.copyWith(data: list));
      event.callback?.call();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDelete(DeleteAnnouncementList event, Emitter<PaginationListState<NewsData>> emit) async {
    try {
      await processRequest(
        () => announcementRepository.deleteAnnouncement(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<NewsData>.from(state.data)..removeWhere((element) => element.id == event.id);
      emit(state.copyWith(data: list));
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}

