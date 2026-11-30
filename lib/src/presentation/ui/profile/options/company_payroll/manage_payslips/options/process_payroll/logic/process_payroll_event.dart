import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';

abstract class ProcessPayrollEvent extends Equatable {
  const ProcessPayrollEvent();

  @override
  List<Object?> get props => [];
}

class TogglePayrollItemSelection extends ProcessPayrollEvent {
  final String id;
  final bool isSelected;

  const TogglePayrollItemSelection(this.id, this.isSelected);

  @override
  List<Object?> get props => [id, isSelected];
}

class RefreshPage extends ProcessPayrollEvent {
  const RefreshPage();
}

class LoadMore extends ProcessPayrollEvent {
  const LoadMore();
}

class FetchData extends ProcessPayrollEvent {
  const FetchData();
}

class LoadGuardTypes extends ProcessPayrollEvent {
  const LoadGuardTypes();
}

class SearchQueryChanged extends ProcessPayrollEvent {
  final String query;

  const SearchQueryChanged(this.query);

  @override
  List<Object?> get props => [query];
}

class DebouncedSearchCommit extends ProcessPayrollEvent {
  const DebouncedSearchCommit();
}

class ApplyGuardTypeFilter extends ProcessPayrollEvent {
  final String? guardTypeId;

  const ApplyGuardTypeFilter(this.guardTypeId);

  @override
  List<Object?> get props => [guardTypeId];
}

class ReleasePayslips extends ProcessPayrollEvent {
  final List<String> guardIds;

  const ReleasePayslips(this.guardIds);

  @override
  List<Object?> get props => [guardIds];
}

class SendPayslipsByEmail extends ProcessPayrollEvent {
  final List<String> guardIds;

  const SendPayslipsByEmail(this.guardIds);

  @override
  List<Object?> get props => [guardIds];
}

class ToggleSelectAllPayrollItems extends ProcessPayrollEvent {
  final List<String> ids;
  final bool select;

  const ToggleSelectAllPayrollItems(this.ids, this.select);

  @override
  List<Object?> get props => [ids, select];
}

class CalculateSalary extends ProcessPayrollEvent {
  const CalculateSalary();
}

class ClearRecalculationWarning extends ProcessPayrollEvent {
  const ClearRecalculationWarning();
}

class ClearReleaseConfirmAfterCalculation extends ProcessPayrollEvent {
  const ClearReleaseConfirmAfterCalculation();
}

class ClearPartialReleaseErrors extends ProcessPayrollEvent {
  const ClearPartialReleaseErrors();
}

class ClearMissingNetWageDialog extends ProcessPayrollEvent {
  const ClearMissingNetWageDialog();
}

class CheckIncompleteTasksBeforeRelease extends ProcessPayrollEvent {
  final List<String> guardIds;

  const CheckIncompleteTasksBeforeRelease(this.guardIds);

  @override
  List<Object?> get props => [guardIds];
}

class SubmitIncompleteTaskDecisions extends ProcessPayrollEvent {
  final List<IncompleteTaskDecision> decisions;

  const SubmitIncompleteTaskDecisions(this.decisions);

  @override
  List<Object?> get props => [decisions];
}

class CloseIncompleteTasksModal extends ProcessPayrollEvent {
  const CloseIncompleteTasksModal();
}

class ResetReleasePayslipsConfirmDialog extends ProcessPayrollEvent {
  const ResetReleasePayslipsConfirmDialog();
}
