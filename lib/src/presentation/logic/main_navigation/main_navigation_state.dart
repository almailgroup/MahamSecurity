import 'package:equatable/equatable.dart';

enum MainNavDestination {
  home('Home'),
  tasks('Tasks/Reports'),
  shift('Shift'),
  shifting('Shifting'),
  instruction('Instruction'),
  setting('Setting');

  final String? value;

  const MainNavDestination(this.value);
}

class MainNavigationState extends Equatable {
  final MainNavDestination destination;

  const MainNavigationState({required this.destination});

  @override
  List<Object?> get props => [destination];

  MainNavigationState copyWith({MainNavDestination? destination}) {
    return MainNavigationState(destination: destination ?? this.destination);
  }
}
