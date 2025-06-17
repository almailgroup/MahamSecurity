import 'package:equatable/equatable.dart';

class UpdateTicketStatus extends Equatable {
  const UpdateTicketStatus({this.status, required this.ticketId});

  final dynamic status;
  final String ticketId;

  @override
  List<Object?> get props => [status, ticketId];
}
