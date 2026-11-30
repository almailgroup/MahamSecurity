import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';

@immutable
sealed class PenaltyListEvent {
  const PenaltyListEvent();
}

class SearchPenaltyList extends PaginationListEvent {
  final String query;

  const SearchPenaltyList(this.query);
}

class DebouncedSearchPenaltyList extends PaginationListEvent {
  const DebouncedSearchPenaltyList();
}

class ApplyPenaltyFilter extends PaginationListEvent {
  const ApplyPenaltyFilter({
    this.status,
    this.fromDate,
    this.toDate,
    this.siteId,
    this.siteName,
    this.siteSupervisorId,
    this.siteSupervisorName,
  });

  final int? status;
  final String? fromDate;
  final String? toDate;
  final String? siteId;
  final String? siteName;
  final String? siteSupervisorId;
  final String? siteSupervisorName;
}

class ClearPenaltyFilters extends PaginationListEvent {
  const ClearPenaltyFilters();
}

class UpdatePenaltyItem extends PaginationListEvent {
  const UpdatePenaltyItem(this.item);

  final PenaltyModel item;
}

class ExportPenaltyListEvent extends PaginationListEvent {
  const ExportPenaltyListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });

  final int exportType;
  final VoidCallback onStart;
  final VoidCallback onStop;
  final void Function(String filePath) onSuccess;
}

