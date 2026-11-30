import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/data.dart';

sealed class GoogleAuthState extends Equatable {
  const GoogleAuthState();

  @override
  List<Object?> get props => [];
}

class GoogleAuthInitialState extends GoogleAuthState {
  const GoogleAuthInitialState();
}

class GoogleAuthLoadingState extends GoogleAuthState {
  const GoogleAuthLoadingState();
}

class GoogleAuthEnableSuccessState extends GoogleAuthState {
  const GoogleAuthEnableSuccessState();
}

class GoogleAuthDisableSuccessState extends GoogleAuthState {
  const GoogleAuthDisableSuccessState();
}

class GoogleAuthQrLoadingState extends GoogleAuthState {
  const GoogleAuthQrLoadingState();
}

class GoogleAuthQrSuccessState extends GoogleAuthState {
  const GoogleAuthQrSuccessState({required this.userInfo});

  final UserData userInfo;

  @override
  List<Object?> get props => [userInfo];
}
