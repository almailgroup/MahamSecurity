import 'package:equatable/equatable.dart';

abstract class EmployeeAvailabilityEvent extends Equatable {
  const EmployeeAvailabilityEvent();
  @override
  List<Object?> get props => [];
}

class FetchEmployeeAvailability extends EmployeeAvailabilityEvent {
  const FetchEmployeeAvailability({this.isLoadMore = false});
  final bool isLoadMore;
  @override
  List<Object?> get props => [isLoadMore];
}

class SearchEmployeeAvailability extends EmployeeAvailabilityEvent {
  const SearchEmployeeAvailability(this.query);
  final String query;
  @override
  List<Object?> get props => [query];
}

class FilterEmployeeAvailability extends EmployeeAvailabilityEvent {
  const FilterEmployeeAvailability(this.daysLeft);
  final String daysLeft;
  @override
  List<Object?> get props => [daysLeft];
}

class ChangePageLimit extends EmployeeAvailabilityEvent {
  const ChangePageLimit(this.limit);
  final int limit;
  @override
  List<Object?> get props => [limit];
}

class ChangeEmployeeAvailabilityWorkforce extends EmployeeAvailabilityEvent {
  const ChangeEmployeeAvailabilityWorkforce(this.assigneeUserType);
  final int assigneeUserType;
  @override
  List<Object?> get props => [assigneeUserType];
}
