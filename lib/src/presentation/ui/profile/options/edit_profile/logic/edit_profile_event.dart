import 'package:image_picker/image_picker.dart';

sealed class EditProfileEvent {}

final class PickImageRequested extends EditProfileEvent {
  final ImageSource source;

  PickImageRequested(this.source);
}
