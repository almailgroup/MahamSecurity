import 'package:equatable/equatable.dart';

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
