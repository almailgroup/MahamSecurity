import 'package:equatable/equatable.dart';

class UpdateTicketStatus extends Equatable {
  const UpdateTicketStatus({this.status, required this.ticketId});

  final dynamic status;
  final String ticketId;

  @override
  List<Object?> get props => [status, ticketId];
}

class LanguageEvent extends Equatable {
  const LanguageEvent({required this.isEnglish});

  final bool isEnglish;

  @override
  List<Object?> get props => [isEnglish];
}

class RefreshDashboardSummaryEvent extends Equatable {
  const RefreshDashboardSummaryEvent();

  @override
  List<Object?> get props => [];
}

class RefreshUserProfileEvent extends Equatable {
  const RefreshUserProfileEvent();

  @override
  List<Object?> get props => [];
}
