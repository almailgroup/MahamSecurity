import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/logic/company_instruction_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class CompanyInstructionBloc extends PaginationListBloc<InstructionResponse> {
  CompanyInstructionBloc(
    super.initialState, {
    required this.instructionRepository,
    required this.loadingHandler,
    required this.companyRepository,
    required this.userRepository,
  }) {
    on<DeleteInstructionList>(onDeleteInstruction);
    on<SearchInstructionList>(_onSearchInstructionList);
    on<DebouncedSearchInstructionList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<ClearInstructionFilters>(_onClearInstructionFilters);
    on<GetSiteList>(_getSiteList);
  }

  bool get isFilterApplied => selectSite != null;

  final InstructionRepository instructionRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;
  final UserRepository userRepository;

  Timer? _debounce;
  String? search;
  List<SiteData>? siteList;
  SiteData? selectSite;

  @override
  Future<List<InstructionResponse>> fetchListData(int page) => _getList(page);

  Future<List<InstructionResponse>> _getList(int page) async {
    return instructionRepository.getInstruction(page: page, search: search, siteId: selectSite?.id);
  }

  Future<void> onDeleteInstruction(
    DeleteInstructionList event,
    Emitter<PaginationListState<InstructionResponse>> emit,
  ) async {
    try {
      await processRequest(
        () {
          return instructionRepository.deleteInstruction(instructionId: event.id);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<InstructionResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  FutureOr<void> _onSearchInstructionList(
    SearchInstructionList event,
    Emitter<PaginationListState<InstructionResponse>> emit,
  ) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchInstructionList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchInstructionList event,
    Emitter<PaginationListState<InstructionResponse>> emit,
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

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<InstructionResponse>> emit) {
    if (!event.selectSite.isNullOrEmpty) {
      selectSite = siteList?.firstWhereOrNull((element) => element.nameWithEmail == event.selectSite || element.name == event.selectSite);
    } else {
      selectSite = null;
    }
    add(const DebouncedSearchInstructionList());
  }

  FutureOr<void> _onClearInstructionFilters(ClearInstructionFilters event, Emitter<PaginationListState<InstructionResponse>> emit) {
    selectSite = null;
    add(const DebouncedSearchInstructionList());
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<InstructionResponse>> emit) async {
    final userType = UserType.fromValue(userRepository.getCurrentUser()?.userType);
    if (!(userType?.showsSiteFilterInLists ?? false)) return;

    try {
      final result = await processRequest(() => companyRepository.getSiteList(page: 0, limit: 0));
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
