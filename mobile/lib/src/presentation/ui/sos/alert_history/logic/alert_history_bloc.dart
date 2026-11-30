import 'dart:async';

import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/utils/enum.dart';

class SilentRefreshAlertHistory extends PaginationListEvent {
  const SilentRefreshAlertHistory();
}

class ExportAlertListEvent extends PaginationListEvent {
  final int exportType;
  final void Function() onStart;
  final void Function() onStop;
  final void Function(String filePath) onSuccess;

  const ExportAlertListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });
}

class ApplyAlertHistoryFilter extends PaginationListEvent {
  final String? fromDate;
  final String? toDate;

  const ApplyAlertHistoryFilter({this.fromDate, this.toDate});
}

class ClearAlertHistoryFilters extends PaginationListEvent {
  const ClearAlertHistoryFilters();
}

final class AlertHistoryBloc extends PaginationListBloc<SosHistoryResponse> {
  AlertHistoryBloc({required GuardRepository guardRepository})
    : _guardRepository = guardRepository,
      super(const PaginationListState<SosHistoryResponse>()) {
    on<SilentRefreshAlertHistory>(_onSilentRefresh, transformer: droppable());
    on<ExportAlertListEvent>(_exportSOSHistory);
    on<ApplyAlertHistoryFilter>(_onApplyFilter);
    on<ClearAlertHistoryFilters>(_onClearFilters);
  }

  final GuardRepository _guardRepository;

  String? startDate;
  String? endDate;

  bool get isFilterApplied => startDate != null || endDate != null;

  @override
  Future<List<SosHistoryResponse>> fetchListData(int page) =>
      _guardRepository.getSosHistory(page: page, limit: pageSize, startDate: startDate, endDate: endDate);

  FutureOr<void> _onApplyFilter(
    ApplyAlertHistoryFilter event,
    Emitter<PaginationListState<SosHistoryResponse>> emit,
  ) {
    startDate = event.fromDate?.isEmpty ?? true ? null : event.fromDate;
    endDate = event.toDate?.isEmpty ?? true ? null : event.toDate;
    add(const RefreshPaginationList());
  }

  FutureOr<void> _onClearFilters(
    ClearAlertHistoryFilters event,
    Emitter<PaginationListState<SosHistoryResponse>> emit,
  ) {
    startDate = null;
    endDate = null;
    add(const RefreshPaginationList());
  }

  Future<void> _onSilentRefresh(
    SilentRefreshAlertHistory event,
    Emitter<PaginationListState<SosHistoryResponse>> emit,
  ) async {
    try {
      final result = await _guardRepository.getSosHistory(
        page: 1,
        limit: pageSize,
        startDate: startDate,
        endDate: endDate,
      );
      emit(PaginationListState<SosHistoryResponse>(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (_) {
      // Silently ignore errors
    }
  }


  Future<void> _exportSOSHistory(
      ExportAlertListEvent event,
      Emitter<PaginationListState<SosHistoryResponse>> emit,
      ) async {
    event.onStart();
    try {
      final queryParams = {
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final filePath = await exportService.downloadFile(
        endpoint: '/sos/export',
        queryParameters: queryParams,
        fileNamePrefix: 'sos-history',
        exportType: ExportType.values.firstWhere((e) => e.value == event.exportType),
      );

      event.onSuccess(filePath);
    } catch (e, st) {
      handleError(e, st);
    } finally {
      event.onStop();
    }
  }
}
