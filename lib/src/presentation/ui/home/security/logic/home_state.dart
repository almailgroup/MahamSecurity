import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/logic/main_navigation/main_navigation_state.dart';

class HomeState extends Equatable {
  final MainNavDestination destination;
  final bool isCheckIn;
  final DateTime? checkInTime;
  final String fullAddress;
  final List<DateTime>? logsList;

  const HomeState({
    required this.destination,
    this.isCheckIn = false,
    this.checkInTime,
    this.fullAddress = '',
    this.logsList,
  });

  @override
  List<Object?> get props => [destination, isCheckIn, checkInTime, fullAddress, logsList];

  HomeState copyWith({
    MainNavDestination? destination,
    bool? isCheckIn,
    DateTime? checkInTime,
    String? fullAddress,
    List<DateTime>? logsList,
  }) {
    return HomeState(
      destination: destination ?? this.destination,
      isCheckIn: isCheckIn ?? this.isCheckIn,
      checkInTime: checkInTime ?? this.checkInTime,
      fullAddress: fullAddress ?? this.fullAddress,
      logsList: logsList ?? this.logsList,
    );
  }

  HomeState checkOut() {
    return HomeState(
      destination: destination,
      isCheckIn: isCheckIn,
      checkInTime: null,
      fullAddress: fullAddress,
      logsList: logsList,
    );
  }
}
