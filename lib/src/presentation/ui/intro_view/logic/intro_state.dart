import 'package:equatable/equatable.dart';

class IntroState extends Equatable {
  final int pageChange;
  final List<IntroModel> introList;
  final bool isSkipped;

  const IntroState({this.pageChange = 0, this.introList = const [], this.isSkipped = false});

  @override
  List<Object?> get props => [pageChange, introList, isSkipped];

  IntroState copyWith({int? pageChange, List<IntroModel>? introList, bool? isSkipped}) {
    return IntroState(
      pageChange: pageChange ?? this.pageChange,
      introList: introList ?? this.introList,
      isSkipped: isSkipped ?? this.isSkipped,
    );
  }
}

class IntroModel {
  final String bgImage;
  final String title;
  final String subtitle;

  IntroModel({required this.bgImage, required this.title, required this.subtitle});
}
