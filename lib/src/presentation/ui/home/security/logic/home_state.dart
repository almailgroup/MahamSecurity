import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/logic/main_navigation/main_navigation_state.dart';

class HomeState extends Equatable {
  final MainNavDestination destination;
  final bool isCheckIn;
  final Duration duration;
  final String fullAddress;

  const HomeState({
    required this.destination,
    this.isCheckIn = false,
    this.duration = Duration.zero,
    this.fullAddress = '',
  });

  @override
  List<Object?> get props => [destination, isCheckIn, duration, fullAddress];

  HomeState copyWith({MainNavDestination? destination, bool? isCheckIn, Duration? duration, String? fullAddress}) {
    return HomeState(
      destination: destination ?? this.destination,
      isCheckIn: isCheckIn ?? this.isCheckIn,
      duration: duration ?? this.duration,
      fullAddress: fullAddress ?? this.fullAddress,
    );
  }
}
